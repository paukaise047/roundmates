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
    return res.status(500).json({ message: error.message });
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
        .status(404)
        .json({ message: "Free Subscription cannot be cancelled" });
    }

    setSubscriptionCancelled(currentSubscription);

    return res.status(200).json(currentSubscription);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

async function getActiveSubscription(userId) {
  const activeSubscription = await Subscription.findOne({
    user: userId,
    status: { $in: ["active", "past_due"] },
  });
  return activeSubscription;
}

async function createFreeSubscription(userId) {
  const freePlan = Plan.findOne({ name: "Free" });
  if (!freePlan) {
    throw "No Free Plan exists";
  }
  const newSubscription = await Subscription.create({
    user: userId,
    plan: freePlan._id,
    tier: freePlan.tier,
    billingCycle: freePlan.billingCycle,
    pricePaid: 0,
    currentPeriodStart: new Date(),
    currentPeriodEnd: new Date("2099-01-01"),
  });

  return newSubscription;
}

async function setSubscriptionCancelled(subscription) {
  if (subscription.status === "expired") {
    throw "Subscription is already expired";
  }

  await Subscription.updateOne(
    { id: subscription.id },
    { $set: { cancelAtPeriodEnd: true, cancelledAt: new Date() } },
  );
}
