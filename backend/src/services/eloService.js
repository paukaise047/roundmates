import Round from "../models/Round.js";
import EloHistory from "../models/EloHistory.js";
import User from "../models/User.js";

// The K-factor caps how far one round can move a player's ELO. 32 is the
// standard chess value.
const K_FACTOR = 32;

// Apply the ELO change for a whole finished game. Called once a game is Finished.
//
// We rate each confirmed round as its own win/loss/draw, but score every round
// against the players' ratings FROZEN at the start of this game. That way the
// order rounds were entered in can't change the outcome: two equal teams who
// split the rounds 1-1 end up exactly where they started.
////
// Standard ELO formula on each team's average rating; both players on a team
// get the same delta.
export async function applyEloForGame(gameSessionId) {

  // loading confirmed rounds
  const rounds = await Round.find({
    gameSession: gameSessionId,
    phase: "Confirmed",
  })
    .sort({ roundNumber: 1 })
    .populate("gameSession")
    .populate({ path: "teams", populate: { path: "players" } });

  if (rounds.length === 0) {
    return;
  }

  // Skip Casual games
  if (rounds[0].gameSession.gameType === "Casual") {
    return;
  }

  // Preventing a double call from applying the change twice.
  const alreadyApplied = await EloHistory.findOne({
    round: { $in: rounds.map((round) => round._id) },
  });
  if (alreadyApplied) {
    return;
  }

  // Freezing the player rating at beginning of game, so each round is rated against the same starting point.
  const frozenElo = new Map();
  const peakElo = new Map();
  for (const round of rounds) {
    for (const team of round.teams) {
      for (const player of team.players) {
        const id = player._id.toString();
        if (!frozenElo.has(id)) {
          frozenElo.set(id, player.elo);
          peakElo.set(id, player.peakElo);
        }
      }
    }
  }

  // The running ELO we build up round by round, starting from a copy of the
  // frozen values, and what we finally save. The frozen map drives the EXPECTED
  // score; this running map chains each history entry (previousElo -> newElo).
  const currentElo = new Map(frozenElo);

  for (const round of rounds) {
    const teamA = round.teams.find((team) => team.side === "A");
    const teamB = round.teams.find((team) => team.side === "B");

    // Each side's rating is the average of its two players' FROZEN ELO.
    const teamAElo = averageFrozenElo(teamA.players, frozenElo);
    const teamBElo = averageFrozenElo(teamB.players, frozenElo);

    // Turn the score into a result for each side: 1 for a win, 0 for a loss,
    // 0.5 each for a draw. we ignore the margin (11-1 counts the same as 11-9).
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

    // Apply the same delta to both players on each side and record history.
    await applyRoundDelta(teamA.players, deltaA, round._id, currentElo, peakElo);
    await applyRoundDelta(teamB.players, deltaB, round._id, currentElo, peakElo);
  }

  // Save each player's final ELO and peak once, now that every round is applied.
  // The same player can appear in several rounds, so we save the running total,
  // not a per-round value.
  for (const [id, elo] of currentElo) {
    await User.findByIdAndUpdate(id, { elo, peakElo: peakElo.get(id) });
  }
}

// The average of a list of players' FROZEN ELO (their rating at game start).
function averageFrozenElo(players, frozenElo) {
  const total = players.reduce(
    (sum, player) => sum + frozenElo.get(player._id.toString()),
    0,
  );
  return total / players.length;
}

// Update the running ELO for each player by delta, lift peakElo if a new high is
// reached, and record one EloHistory entry per player for this round. This only
// touches the in-memory maps and writes history — the User documents are saved
// once at the end of applyEloForGame.
async function applyRoundDelta(players, delta, roundId, currentElo, peakElo) {
  for (const player of players) {
    const id = player._id.toString();
    const previousElo = currentElo.get(id);
    // Math.max(0, …) picks the larger of the two, so a big loss can bring ELO
    // down to 0 but never below it. A player can't have a negative rating.
    const newElo = Math.max(0, previousElo + delta);

    currentElo.set(id, newElo);
    if (newElo > peakElo.get(id)) {
      peakElo.set(id, newElo);
    }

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
