import GameParticipation from "../models/GameParticipation.js";
import User from "../models/User.js";
import Round from "../models/Round.js";
import Team from "../models/Team.js";
import EloHistory from "../models/EloHistory.js";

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
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to load stats" });
  }
}

// GET /api/users/me/premium-stats
// Stats that are only shown to premium users. The frontend only calls this
// endpoint when the user is premium, so we don't waste these queries on
// everyone else. The id again comes from req.userId (set by requireAuth).
export async function getMyPremiumStats(req, res) {
  try {
    // ── Win rate & win streak ──
    // Find the teams this user has ever played on first, so the round query
    // below only touches rounds this user was actually part of — instead of
    // loading every Confirmed round in the entire app (all users, all games)
    // and filtering down to this one user in JS afterwards.
    const myTeams = await Team.find({ players: req.userId }).select("_id");
    const myTeamIds = myTeams.map((t) => t._id);

    // Load all confirmed rounds where the user played, together with the game
    // session (to read gameType) and the teams and their players (to figure
    // out which side the user was on). Only ranked "Elo" games count towards
    // win rate/streak, so we filter Casual games out in the loop below.
    const confirmedRounds = await Round.find({
      phase: "Confirmed",
      teams: { $in: myTeamIds },
    })
      .populate("gameSession")
      .populate({
        path: "teams",
        populate: { path: "players", select: "_id" },
      });

    let wins = 0;
    let losses = 0;
    let winStreak = 0;
    let streakCounting = true;

    const sorted = confirmedRounds.sort(
      (a, b) => new Date(b.confirmedAt) - new Date(a.confirmedAt),
    );

    for (const round of sorted) {
      // Only ranked ELO games affect win rate/streak; skip Casual games.
      if (round.gameSession?.gameType !== "Elo") continue;

      const teamA = round.teams.find((t) => t.side === "A");
      const teamB = round.teams.find((t) => t.side === "B");
      if (!teamA || !teamB) continue;

      const userId = req.userId.toString();
      const onA = teamA.players.some((p) => p._id.toString() === userId);
      const onB = teamB.players.some((p) => p._id.toString() === userId);
      if (!onA && !onB) continue;

      const won = onA
        ? round.scoreTeamA > round.scoreTeamB
        : round.scoreTeamB > round.scoreTeamA;

      if (won) {
        wins++;
        if (streakCounting) winStreak++;
      } else {
        losses++;
        streakCounting = false;
      }
    }

    const totalRounds = wins + losses;
    const winRate =
      totalRounds > 0 ? Math.round((wins / totalRounds) * 100) : null;

    // "Global Rank" = where this user stands among all players, by ELO.
    // Only meaningful once they've actually finished an Elo round — everyone
    // who hasn't played yet sits at the same default 1000 ELO, so ranking them
    // would just reflect how many other unranked accounts happen to exist,
    // not any real standing. Load our own ELO, then count how many players
    // rank higher. My rank = playersAbove + 1, expressed as "Top X%".
    let globalRankPercent = null;
    if (totalRounds > 0) {
      const me = await User.findById(req.userId).select("elo");
      const totalPlayers = await User.countDocuments();
      const playersAbove = await User.countDocuments({ elo: { $gt: me.elo } });
      globalRankPercent = Math.round(((playersAbove + 1) / totalPlayers) * 100);
    }

    // ── ELO this month ──
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const eloEntries = await EloHistory.find({
      user: req.userId,
      createdAt: { $gte: startOfMonth },
    });
    const eloThisMonth = eloEntries.reduce(
      (sum, entry) => sum + entry.eloChange,
      0,
    );

    res
      .status(200)
      .json({ globalRankPercent, winRate, winStreak, eloThisMonth });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to load premium stats" });
  }
}
