import { stripe, STRIPE_WEBHOOK_SECRET } from "../config.js";
import User from "../models/User.js";

export async function handleStripeWebhook(req, res) {
  const signature = req.headers["stripe-signature"];

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      STRIPE_WEBHOOK_SECRET,
    );
  } catch (error) {
    console.error(error);
    return res
      .status(400)
      .json({ message: "Webhook signature verification failed" });
  }

  try {
    if (event.type === "checkout.session.completed") {
      await handleCheckoutCompleted(event.data.object);
    } else if (event.type === "customer.subscription.updated") {
      await handleSubscriptionUpdated(event.data.object);
    } else if (event.type === "customer.subscription.deleted") {
      await handleSubscriptionDeleted(event.data.object);
    }
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Webhook handler failed" });
  }

  return res.status(200).json({ received: true });
}

async function handleCheckoutCompleted(session) {
  if (session.mode !== "subscription") return; //ignore one time payments

  const userId = session.client_reference_id;
  const user = await User.findById(userId).select("-profilePicture");

  if (!user) {
    // just acknowledge so stripe does not retry
    return;
  }

  const stripeSubscription = await stripe.subscriptions.retrieve(
    session.subscription,
  );

  const item = stripeSubscription.items.data[0];

  user.isPremium = true;
  user.cancelAtPeriodEnd = stripeSubscription.cancel_at_period_end;
  user.currentPeriodEnd = toDate(item.current_period_end);
  user.stripeSubscriptionId = stripeSubscription.id;

  await user.save();
  return;
}

async function handleSubscriptionUpdated(subscription) {
  const user = await User.findOne({
    stripeCustomerId: subscription.customer,
  }).select("-profilePicture");
  if (!user) return;

  const item = subscription.items.data[0];
  user.isPremium =
    subscription.status === "active" || subscription.status === "past_due";

  // A scheduled cancellation shows up as cancel_at_period_end === true on older
  // Stripe API versions, or as a cancel_at timestamp on newer ones.
  user.cancelAtPeriodEnd =
    subscription.cancel_at_period_end === true ||
    subscription.cancel_at != null;
  user.currentPeriodEnd = toDate(item.current_period_end);

  await user.save();
}

async function handleSubscriptionDeleted(subscription) {
  const user = await User.findOne({
    stripeCustomerId: subscription.customer,
  }).select("-profilePicture");
  if (!user) return;

  user.isPremium = false;
  user.cancelAtPeriodEnd = false;
  user.currentPeriodEnd = null;
  user.stripeSubscriptionId = null;
  await user.save();
}

// Stripe timestamps are seconds; JS Date wants milliseconds.
function toDate(unixSeconds) {
  return new Date(unixSeconds * 1000);
}
