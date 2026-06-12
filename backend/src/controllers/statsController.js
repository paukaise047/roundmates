import GameParticipation from "../models/GameParticipation.js";
import User from "../models/User.js";

// These models are referenced through .populate() below. Importing them makes
// sure Mongoose has registered them, otherwise populate throws.
import "../models/GameSession.js";

// GET /api/users/me/stats
// Computes the logged-in user's profile stats. The id comes from req.userId,
// which requireAuth read from the token.
export async function getMyStats(req, res) {
  try {
    // Load every game this user joined and pull in the linked session, so we
    // can read each session's status.
    const participations = await GameParticipation.find({
      user: req.userId,
    }).populate("gameSession");

    // "Games played" = participations whose session has already been finished.
    // The "p.gameSession &&" guard skips sessions that were deleted (null).
    const finished = participations.filter(
      (p) => p.gameSession && p.gameSession.status === "Finished",
    );
    const gamesPlayed = finished.length;

    // "Most games in one day" = the busiest day. Count finished games per
    // calendar day, then keep the highest day count.
    const countsByDay = {};
    for (const p of finished) {
      // toISOString() -> "2026-06-10T18:00:00.000Z"; slice(0, 10) keeps just
      // the "2026-06-10" day part, so all games of one day share a key.
      const day = p.gameSession.scheduledAt.toISOString().slice(0, 10);
      countsByDay[day] = (countsByDay[day] || 0) + 1;
    }

    // Start at 0 so "no games yet" naturally stays 0.
    let mostGamesInOneDay = 0;
    for (const count of Object.values(countsByDay)) {
      if (count > mostGamesInOneDay) {
        mostGamesInOneDay = count;
      }
    }

    res.status(200).json({ gamesPlayed, mostGamesInOneDay });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to load stats", error: error.message });
  }
}

// GET /api/users/me/premium-stats
// Stats that are only shown to premium users. The frontend only calls this
// endpoint when the user is premium, so we don't waste these queries on
// everyone else. The id again comes from req.userId (set by requireAuth).
export async function getMyPremiumStats(req, res) {
  try {
    // "Global Rank" = where this user stands among all players, by ELO.
    // Load our own ELO, then count how many players rank higher.
    // My rank = playersAbove + 1, expressed as "Top X%".
    // Note: countDocuments scans the users without an index on `elo`. With many
    // users you could add `userSchema.index({ elo: -1 })` in User.js for speed.
    const me = await User.findById(req.userId).select("elo");
    const totalPlayers = await User.countDocuments();
    const playersAbove = await User.countDocuments({ elo: { $gt: me.elo } });
    const globalRankPercent = Math.round(
      ((playersAbove + 1) / totalPlayers) * 100,
    );

    res.status(200).json({ globalRankPercent });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to load premium stats", error: error.message });
  }
}
