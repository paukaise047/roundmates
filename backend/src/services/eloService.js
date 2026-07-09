import Round from "../models/Round.js";
import EloHistory from "../models/EloHistory.js";

// The K-factor controls how big a single round's ELO swing can be. 32 is the
// classic chess value: a player who fully out- or under-performs expectation
// moves by at most 32 points in one round.
const K_FACTOR = 32;

// Apply the ELO change for one confirmed round.
//
// The confirmation flow calls this after a round becomes "Confirmed". It is a
// no-op for Casual games, and it never applies twice for the same round.
//
// We use the standard ELO formula on the two teams' average ratings: winning
// against a stronger team gains more than winning against a weaker one, and
// both players on a team get the same delta.
export async function applyEloForRound(roundId) {
  // Load the round together with the data we need: the game session (to read
  // gameType) and both teams with their players (to read each player's elo).
  // The nested populate replaces the Team and User ObjectIds with the full
  // documents so we can read .players and .elo directly.
  const round = await Round.findById(roundId)
    .populate("gameSession")
    .populate({ path: "teams", populate: { path: "players" } });

  if (!round) {
    return;
  }

  if (round.phase !== "Confirmed") {
    return;
  }

  // Skip Casual games entirely — they have no ELO restriction and never change
  // any player's ELO.
  if (round.gameSession.gameType === "Casual") {
    return;
  }

  // Idempotency guard: if we already wrote history for this round, do nothing.
  // This prevents a double call from applying the change twice.
  const alreadyApplied = await EloHistory.findOne({ round: round._id });
  if (alreadyApplied) {
    return;
  }

  // Find the two sides. Every round is 2v2, so each side has two players.
  const teamA = round.teams.find((team) => team.side === "A");
  const teamB = round.teams.find((team) => team.side === "B");

  // Each side's rating is the average ELO of its two players.
  const teamAElo = averageElo(teamA.players);
  const teamBElo = averageElo(teamB.players);

  // Turn the score into a result for each side: 1 for a win, 0 for a loss,
  // 0.5 each for a draw. We ignore the margin (11-1 counts the same as 11-9).
  let resultA;
  let resultB;
  if (round.scoreTeamA > round.scoreTeamB) {
    resultA = 1;
    resultB = 0;
  } else if (round.scoreTeamA < round.scoreTeamB) {
    resultA = 0;
    resultB = 1;
  } else {
    resultA = 0.5;
    resultB = 0.5;
  }

  // Expected score from the standard ELO formula. expectedA is how likely team
  // A was to win based on the rating gap; the two expectations sum to 1.
  // "10 ** x" is the exponent operator (same as Math.pow(10, x)).
  const expectedA = 1 / (1 + 10 ** ((teamBElo - teamAElo) / 400));
  const expectedB = 1 - expectedA;

  // The delta is K times how much each side beat (or missed) its expectation.
  // Math.round keeps ELO an integer.
  const deltaA = Math.round(K_FACTOR * (resultA - expectedA));
  const deltaB = Math.round(K_FACTOR * (resultB - expectedB));

  // Apply the same delta to both players on each side.
  await applyDeltaToPlayers(teamA.players, deltaA, round._id);
  await applyDeltaToPlayers(teamB.players, deltaB, round._id);
}

// The average ELO of a list of players.
function averageElo(players) {
  const total = players.reduce((sum, player) => sum + player.elo, 0);
  return total / players.length;
}

// Update each player's ELO by delta, lift peakElo if a new high is reached, and
// record one EloHistory entry per player.
async function applyDeltaToPlayers(players, delta, roundId) {
  for (const player of players) {
    const previousElo = player.elo;
    // Math.max(0, …) picks the larger of the two, so a big loss can bring ELO
    // down to 0 but never below it. A player can't have a negative rating.
    const newElo = Math.max(0, previousElo + delta);

    player.elo = newElo;
    if (newElo > player.peakElo) {
      player.peakElo = newElo;
    }
    // Wait for each save so the stored ELO stays consistent before we move on.
    await player.save();

    await EloHistory.create({
      user: player._id,
      round: roundId,
      previousElo,
      newElo,
      // The real change after the zero-floor, so history matches the stored ELO
      // (e.g. a −50 loss from 30 records −30, not −50).
      eloChange: newElo - previousElo,
    });
  }
}
