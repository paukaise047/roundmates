import GameParticipation from "../models/GameParticipation.js";
import Subscription from "../models/Payment/Subscription.js";

// Free users may host (create) at most this many games per calendar month.
// Premium users have no limit.
const FREE_MONTHLY_HOST_LIMIT = 3;

// Works out whether a user is allowed to host another game right now.
// Returns the same object for both the createGame guard and the
// GET /api/games/host-eligibility endpoint, so the rule lives in one place.
//
// Shape: { isPremium, canHost, limit, hostedThisMonth, remaining }
// For premium users hostedThisMonth/remaining are null (the count isn't needed).
export async function getHostEligibility(userId) {
  // Premium = an active (or past_due) subscription whose tier is "Premium".
  // This mirrors getActiveSubscription in subscriptionController.js. A user with
  // no subscription document at all gets null here and counts as Free.
  const subscription = await Subscription.findOne({
    user: userId,
    status: { $in: ["active", "past_due"] },
  });
  const isPremium = subscription?.tier === "Premium";

  if (isPremium) {
    return {
      isPremium: true,
      canHost: true,
      limit: FREE_MONTHLY_HOST_LIMIT,
      hostedThisMonth: null,
      remaining: null,
    };
  }

  // Free user: count the games they hosted since the 1st of the current month.
  // new Date(year, month, 1) is midnight on day 1 of this month, so the calendar
  // month boundary is the reset — no scheduled job needed. The host's
  // participation is created with isHost:true and joinedAt = creation time.
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const hostedThisMonth = await GameParticipation.countDocuments({
    user: userId,
    isHost: true,
    joinedAt: { $gte: startOfMonth },
  });

  return {
    isPremium: false,
    canHost: hostedThisMonth < FREE_MONTHLY_HOST_LIMIT,
    limit: FREE_MONTHLY_HOST_LIMIT,
    hostedThisMonth,
    remaining: Math.max(0, FREE_MONTHLY_HOST_LIMIT - hostedThisMonth),
  };
}
