import Plan from "../models/Payment/Plan.js";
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

export async function upgradeSubscription(req, res) {
  try {
    const planName = req.body.planName;
    if (!planName) {
      return res.status(400).json({ message: "Plan name is missing" });
    }
    const plan = await Plan.findOne({ name: planName });
    if (!plan) {
      const error = new Error(`No plan with the name ${planName} exists`);
      error.status = 404;
      throw error;
    }

    const currentSubscription = await getActiveSubscription(req.userId);
    if (currentSubscription) {
      if (currentSubscription.tier === "Premium") {
        return res
          .status(400)
          .json({ message: "User already has Premium membership." });
      }
      await setSubscriptionExpired(currentSubscription);
    }

    const newSubscription = await createNewSubscription(req.userId, plan);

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
