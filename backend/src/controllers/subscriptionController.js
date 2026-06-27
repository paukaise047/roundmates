import { stripe } from "../config.js";
import Plan from "../models/Payment/Plan.js";
import Invoice from "../models/Payment/Invoice.js";
import Subscription from "../models/Payment/Subscription.js";

export async function getMySubscription(req, res) {
  try {
    const subscription = await getActiveSubscription(req.userId);
    if (!subscription) {
      return res
        .status(404)
        .json({ message: "No active Subscription was found" });
    }

    return res.status(200).json(subscription);
  } catch (error) {
    return res.status(error.status || 500).json({ message: error.message });
  }
}

export async function cancelSubscription(req, res) {
  try {
    const currentSubscription = await getActiveSubscription(req.userId);
    if (!currentSubscription) {
      return res
        .status(404)
        .json({ message: "No active Subscription was found" });
    }

    if (currentSubscription.tier === "Free") {
      return res
        .status(400)
        .json({ message: "Free Subscription cannot be cancelled" });
    }

    const updatedSubscription =
      await setSubscriptionCancelled(currentSubscription);

    return res.status(200).json(updatedSubscription);
  } catch (error) {
    return res.status(error.status || 500).json({ message: error.message });
  }
}

export async function resumeSubscription(req, res) {
  try {
    const currentSubscription = await getActiveSubscription(req.userId);
    if (!currentSubscription) {
      return res
        .status(404)
        .json({ message: "No active Subscription was found" });
    }

    if (currentSubscription.tier === "Free") {
      return res
        .status(400)
        .json({ message: "Free Subscription cannot be resumed" });
    }

    const updatedSubscription =
      await setSubscriptionResumed(currentSubscription);

    return res.status(200).json(updatedSubscription);
  } catch (error) {
    return res.status(error.status || 500).json({ message: error.message });
  }
}

export async function upgradeSubscription(req, res) {
  try {
    const session = await stripe.checkout.sessions.retrieve(
      req.params.sessionId,
      { expand: ["line_items", "invoice"] },
    );

    // If we already processed this checkout (e.g. the success page was
    // reloaded or the back button was used), don't upgrade again.
    if (session.invoice) {
      const existingInvoice = await Invoice.findOne({
        providerRef: session.invoice.id,
      });
      if (existingInvoice) {
        const subscription = await Subscription.findById(
          existingInvoice.subscription,
        );
        return res.status(200).json(subscription);
      }
    }

    const priceId = session.line_items?.data[0]?.price?.id;
    if (!priceId) {
      return res.status(400).json({ message: "Price ID is missing" });
    }
    const plan = await Plan.findOne({ priceId: priceId });
    if (!plan) {
      const error = new Error(`No plan with the provided price id exists`);
      error.status = 404;
      throw error;
    }

    if (session.payment_status !== "paid") {
      return res.status(400).json({ message: "Checkout was not paid" });
    }

    const currentSubscription = await getActiveSubscription(req.userId);

    if (currentSubscription) {
      if (currentSubscription.tier === "Premium") {
        // The user is already on Premium. This normally means the success
        // page sent this request twice (React StrictMode fires the effect
        // twice in dev, or the page was reloaded).
        return res.status(200).json(currentSubscription);
      }
      await setSubscriptionExpired(currentSubscription);
    }

    let newSubscription;
    try {
      newSubscription = await createNewSubscription(req.userId, plan);
    } catch (error) {
      // A second request running at the same time may have created the live
      // subscription first. The unique index "one_live_subscription_per_user"
      // then rejects ours with a duplicate-key error (code 11000). In that
      // case the upgrade already happened, so return the existing one.
      if (error.code === 11000) {
        const existing = await getActiveSubscription(req.userId);
        return res.status(200).json(existing);
      }
      throw error;
    }

    await Invoice.create({
      subscription: newSubscription.id,
      user: req.userId,
      amount: session.invoice.amount_paid,
      currency: session.invoice.currency,
      periodStart: session.invoice.period_start,
      periodEnd: session.invoice.period_end,
      status: session.invoice.status,
      provider: "stripe",
      providerRef: session.invoice.id,
    });

    return res.status(201).json(newSubscription);
  } catch (error) {
    return res.status(error.status || 500).json({ message: error.message });
  }
}

async function getActiveSubscription(userId) {
  const activeSubscription = await Subscription.findOne({
    user: userId,
    status: { $in: ["active", "past_due"] },
  });
  return activeSubscription;
}

async function setSubscriptionExpired(subscription) {
  subscription.status = "expired";

  return await subscription.save();
}

async function createNewSubscription(userId, plan) {
  const start = new Date();

  const newSubscription = await Subscription.create({
    user: userId,
    plan: plan.id,
    tier: plan.tier,
    billingCycle: plan.billingCycle,
    pricePaid: plan.price,
    currency: plan.currency,
    currentPeriodStart: start,
    currentPeriodEnd: computePeriodEnd(start, plan.billingCycle),
  });

  return newSubscription;
}

async function setSubscriptionCancelled(subscription) {
  if (subscription.cancelAtPeriodEnd === true) {
    const error = new Error("Subscription is already cancelled.");
    error.status = 400;
    throw error;
  }

  if (subscription.status === "expired") {
    const error = new Error("Subscription is already expired.");
    error.status = 400;
    throw error;
  }

  subscription.cancelAtPeriodEnd = true;
  subscription.cancelledAt = new Date();

  return await subscription.save();
}

async function setSubscriptionResumed(subscription) {
  if (subscription.cancelAtPeriodEnd !== true) {
    const error = new Error("Subscription is not cancelled.");
    error.status = 400;
    throw error;
  }

  subscription.cancelAtPeriodEnd = false;
  subscription.cancelledAt = null;

  return await subscription.save();
}

function computePeriodEnd(start, billingCycle) {
  const end = new Date(start); // copy so we don't mutate the original start date

  if (billingCycle === "Monthly") {
    end.setMonth(end.getMonth() + 1);
  } else if (billingCycle === "Yearly") {
    end.setFullYear(end.getFullYear() + 1);
  } else {
    // billingCycle === "None" (Free plan) → no real end, far-future placeholder
    return new Date("2099-01-01");
  }

  return end;
}
