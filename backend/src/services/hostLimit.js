import GameSession from "../models/GameSession.js";
import User from "../models/User.js";

// Free users may host (create) at most this many games per calendar month.
// Premium users have no limit.
const FREE_MONTHLY_HOST_LIMIT = 3;

// Hosts who leave this many games without submitting a result get suspended
// from hosting (see markNoResultsGames in gameProgress.js), even if premium.
export const NO_RESULTS_HOST_BAN_THRESHOLD = 3;

// How long a hosting suspension lasts once triggered.
export const HOST_BAN_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// Works out whether a user is allowed to host another game right now.
// Returns the same object for both the createGame guard and the
// GET /api/games/host-eligibility endpoint, so the rule lives in one place.
//
// Shape: { isPremium, canHost, limit, hostedThisMonth, remaining, reason, hostBannedUntil }
// For premium users hostedThisMonth/remaining are null (the count isn't needed).
// reason/hostBannedUntil are only present when canHost is false because of a
// hosting-abuse suspension (applies regardless of isPremium).
export async function getHostEligibility(userId) {
  const user = await User.findById(userId).select("-profilePicture");

  // Hosting-abuse suspension takes priority over the premium/free-limit rules
  // below, since it applies to premium and free users alike.
  if (user?.hostBannedUntil && user.hostBannedUntil > new Date()) {
    return {
      isPremium: !!user.isPremium,
      canHost: false,
      reason: "hostBanned",
      hostBannedUntil: user.hostBannedUntil,
      limit: FREE_MONTHLY_HOST_LIMIT,
      hostedThisMonth: null,
      remaining: null,
    };
  }

  if (user?.isPremium) {
    return {
      isPremium: true,
      canHost: true,
      limit: FREE_MONTHLY_HOST_LIMIT,
      hostedThisMonth: null,
      remaining: null,
    };
  }

  // Free user: count the games they created since the 1st of the current month.
  // new Date(year, month, 1) is midnight on day 1 of this month, so the calendar
  // month boundary is the reset — no scheduled job needed. We count GameSession
  // documents by createdBy/createdAt (an immutable record of who created the
  // game) rather than GameParticipation: participations are deleted when a user
  // leaves and their isHost flag is reassigned on host promotion, so counting
  // them let a free user host → leave → host again forever.
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const hostedThisMonth = await GameSession.countDocuments({
    createdBy: userId,
    createdAt: { $gte: startOfMonth },
  });

  return {
    isPremium: false,
    canHost: hostedThisMonth < FREE_MONTHLY_HOST_LIMIT,
    limit: FREE_MONTHLY_HOST_LIMIT,
    hostedThisMonth,
    remaining: Math.max(0, FREE_MONTHLY_HOST_LIMIT - hostedThisMonth),
  };
}
