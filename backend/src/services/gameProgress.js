import Round from '../models/Round.js';
import GameSession from '../models/GameSession.js';
import GameParticipation from '../models/GameParticipation.js';
import RoundConfirmation from '../models/RoundConfirmation.js';
import Spot from '../models/Spot.js';
import { applyEloForRound } from './eloService.js';

const NO_RESULTS_DEADLINE_MS = 24 * 60 * 60 * 1000;

// Mark Full games as NoResultsSubmitted when the host hasn't submitted any
// rounds within the deadline after the scheduled start time.
export async function markNoResultsGames() {
  const cutoff = new Date(Date.now() - NO_RESULTS_DEADLINE_MS);

  // Find every game that is still Full and whose scheduled time is past the deadline.
  const overdueSessions = await GameSession.find({
    status: 'Full',
    scheduledAt: { $lte: cutoff },
  });

  for (const session of overdueSessions) {
    // Check whether the host submitted at least one non-draft round.
    const submittedRound = await Round.findOne({
      gameSession: session._id,
      isDraft: false,
    });

    // No submission found → mark the game accordingly.
    if (!submittedRound) {
      await GameSession.findByIdAndUpdate(session._id, {
        status: 'NoResultsSubmitted',
      });
    }
  }
}

// Delete games that never filled up. A game is "Open" only while it has fewer than
// 4 players, so an Open game whose scheduledAt is in the past can never be played.
// We remove it and everything attached to it. Open games have no rounds yet (rounds
// are created only after a game is Full), so this mirrors the last-player teardown in
// leaveGame.js: participations -> session -> spot.
export async function deleteExpiredOpenGames() {
  const now = new Date();

  // status "Open" = not full (fewer than 4 players); $lte: now = start time has passed.
  const expiredOpenGames = await GameSession.find({
    status: 'Open',
    scheduledAt: { $lte: now },
  });

  for (const session of expiredOpenGames) {
    await GameParticipation.deleteMany({ gameSession: session._id });
    await GameSession.findByIdAndDelete(session._id);
    await Spot.findByIdAndDelete(session.spot);
  }
}

// A round's result is final ("terminal") when it is Confirmed, or when it has
// been Disputed twice. After the FIRST dispute the round is NOT terminal yet —
// the game stays open so the host can correct it. Only the second dispute
// permanently closes the round.
function isTerminal(round) {
  return round.status === 'Confirmed' || (round.status === 'Disputed' && round.disputeCount >= 2);
}

// If every round of a game is terminal, mark the game as Finished and apply the
// ELO change for every round.
// Call this AFTER you have already saved the round's new status — it re-reads
// the rounds from the DB, so it sees your latest change.
export async function finishGameIfDone(gameSessionId) {
  const rounds = await Round.find({ gameSession: gameSessionId });
  if (rounds.every(isTerminal)) {
    await GameSession.findByIdAndUpdate(gameSessionId, { status: 'Finished' });

    // The game is over → update everyone's ELO, but ONLY for rounds that ended
    // Confirmed. A round that was disputed twice (status 'Disputed') stays
    // contested and must not count towards ELO. applyEloForRound also skips
    // Casual games and never applies twice for the same round.
    for (const round of rounds) {
      if (round.status === 'Confirmed') {
        await applyEloForRound(round._id);
      }
    }
  }
}

// Resolve rounds whose 24 h review window has closed.
// Called lazily when a user loads their games. During the window non-hosts may
// dispute; here we read those responses and turn the round into Confirmed (no
// dispute) or Disputed (at least one dispute), then apply ELO / finish the game.
export async function autoConfirmExpiredRounds() {
  // TEST: review window shortened to 1 minute so we can click through the flow
  // without waiting a day. Set back to 24 * 60 * 60 * 1000 (24 h) before demo.
  const WINDOW_MS = 60 * 1000;
  const cutoff = new Date(Date.now() - WINDOW_MS);

  // Find all rounds that are Pending, finalized (not draft), and older than 24h.
  const expiredRounds = await Round.find({
    isDraft: false,
    status: 'Pending',
    updatedAt: { $lte: cutoff },
  });

  for (const round of expiredRounds) {
    // Record an auto-confirm for every non-host who stayed quiet during the
    // window, so the DB keeps one confirmation entry per player.
    const nonHosts = await GameParticipation.find({
      gameSession: round.gameSession,
      isHost: false,
    });
    const existing = await RoundConfirmation.find({ round: round._id });
    const respondedUserIds = new Set(existing.map((c) => c.user.toString()));

    for (const participant of nonHosts) {
      if (!respondedUserIds.has(participant.user.toString())) {
        await RoundConfirmation.create({
          round: round._id,
          user: participant.user,
          isConfirmed: true,
          respondedAt: new Date(),
        });
      }
    }

    // Did anyone dispute during the 24 h window?
    const allConfirmations = await RoundConfirmation.find({ round: round._id });
    const wasDisputed = allConfirmations.some((c) => !c.isConfirmed);

    if (wasDisputed) {
      // The host may now correct the scores (see saveRounds). disputeCount goes
      // up; a second dispute later closes the round permanently.
      await Round.findByIdAndUpdate(round._id, {
        status: 'Disputed',
        disputeCount: round.disputeCount + 1,
      });
    } else {
      // Nobody disputed → the result counts. ELO is applied later, once the
      // whole game is Finished (see finishGameIfDone).
      await Round.findByIdAndUpdate(round._id, {
        status: 'Confirmed',
        confirmedAt: new Date(),
      });
    }

    await finishGameIfDone(round.gameSession);
  }

  // Host deadline: a round that was Disputed but NOT corrected by the host
  // within 24 h closes permanently. We bump disputeCount to 2 so isTerminal()
  // treats it as final. These rounds stay contested → no ELO is applied.
  // (When the host DOES correct in time, saveRounds deletes this round and
  // recreates it as Pending, which resets updatedAt and the 24 h window.)
  const expiredDisputes = await Round.find({
    status: 'Disputed',
    disputeCount: { $lt: 2 },
    updatedAt: { $lte: cutoff },
  });

  for (const round of expiredDisputes) {
    await Round.findByIdAndUpdate(round._id, { disputeCount: 2 });
    await finishGameIfDone(round.gameSession);
  }
}
