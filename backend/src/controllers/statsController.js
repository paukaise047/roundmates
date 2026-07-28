import GameParticipation from "../models/GameParticipation.js";
import User from "../models/User.js";
import Round from "../models/Round.js";
import Team from "../models/Team.js";
import EloHistory from "../models/EloHistory.js";
import "../models/GameSession.js";

//GET /api/users/me/stats
export async function getMyStats(req, res) {
  try {
    const participations = await GameParticipation.find({
      user: req.userId,
    }).populate("gameSession");

    const finished = participations.filter(
      (p) => p.gameSession && p.gameSession.status === "Finished",
    );
    const gamesPlayed = finished.length;

    const countsByDay = {};
    for (const p of finished) {
      // toISOString() -> "2026-06-10T18:00:00.000Z"; slice(0, 10) keeps just the "2026-06-10" day part, so all games of one day share a key.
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
    res.status(500).json({ message: "Failed to load stats" });
  }
}

// GET /api/users/me/premium-stats
export async function getMyPremiumStats(req, res) {
  try {
    // ── Win rate & win streak ──
    const myTeams = await Team.find({ players: req.userId }).select("_id");
    const myTeamIds = myTeams.map((t) => t._id);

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
    // Only meaningful once they've actually finished an Elo round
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
    res.status(500).json({ message: "Failed to load premium stats" });
  }
}
