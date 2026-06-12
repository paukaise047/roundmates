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

async function getActiveSubscription(userId) {
  const activeSubscription = await Subscription.findOne({
    user: userId,
    status: { $in: ["active", "past_due"] },
  });

  return activeSubscription;
}
