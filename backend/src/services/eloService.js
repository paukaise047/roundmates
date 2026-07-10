import Round from "../models/Round.js";
import EloHistory from "../models/EloHistory.js";
import User from "../models/User.js";

// The K-factor controls how big a single round's ELO swing can be. 32 is the
// classic chess value: a player who fully out- or under-performs expectation
// moves by at most 32 points in one round.
const K_FACTOR = 32;

// Apply the ELO change for a whole finished game.
//
// The confirmation flow calls this once a game is Finished. We still rate each
// confirmed round as its own game (win / loss / draw), but every round is
// scored against the players' ratings as they were at the START of this game —
// we "freeze" them. That way the order the rounds were entered in cannot change
// the outcome: two equal teams who split the rounds 1-1 end up exactly where
// they started, instead of leaving whoever won the first round slightly down.
// (This is the same idea as FIDE chess rating periods, which score every game
// in a period against your starting rating.)
//
// It is a no-op for Casual games, and it never applies twice for the same game.
//
// We use the standard ELO formula on the two teams' average ratings: winning
// against a stronger team gains more than winning against a weaker one, and
// both players on a team get the same delta.
export async function applyEloForGame(gameSessionId) {
  // Load this game's confirmed rounds together with the data we need: the game
  // session (to read gameType) and both teams with their players (to read each
  // player's elo). We sort by roundNumber so the history entries read in the
  // order the rounds were played. The nested populate replaces the Team and
  // User ObjectIds with the full documents so we can read .players and .elo.
  const rounds = await Round.find({
    gameSession: gameSessionId,
    phase: "Confirmed",
  })
    .sort({ roundNumber: 1 })
    .populate("gameSession")
    .populate({ path: "teams", populate: { path: "players" } });

  // No confirmed rounds → nothing to rate.
  if (rounds.length === 0) {
    return;
  }

  // Skip Casual games entirely — they have no ELO restriction and never change
  // any player's ELO.
  if (rounds[0].gameSession.gameType === "Casual") {
    return;
  }

  // Idempotency guard: if we already wrote history for any round of this game,
  // do nothing. This prevents a double call from applying the change twice.
  const alreadyApplied = await EloHistory.findOne({
    round: { $in: rounds.map((round) => round._id) },
  });
  if (alreadyApplied) {
    return;
  }

  // FREEZE: snapshot every player's rating at the start of the game. Every
  // round below is scored against these frozen numbers, so round order does not
  // matter. We key the maps by the player's id as a string, because ObjectIds
  // are objects and can't be compared with === inside a Map.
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

  // The running ELO we build up as we apply each round. It starts from the
  // frozen values (new Map(...) copies the entries) and is what we finally save.
  // Only the EXPECTED score below reads the frozen map; the running map just
  // lets each round's history entry chain correctly (previousElo -> newElo).
  const currentElo = new Map(frozenElo);

  for (const round of rounds) {
    // Find the two sides. Every round is 2v2, so each side has two players.
    const teamA = round.teams.find((team) => team.side === "A");
    const teamB = round.teams.find((team) => team.side === "B");

    // Each side's rating is the average of its two players' FROZEN ELO.
    const teamAElo = averageFrozenElo(teamA.players, frozenElo);
    const teamBElo = averageFrozenElo(teamB.players, frozenElo);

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
