import Round from '../models/Round.js';
import GameSession from '../models/GameSession.js';
import GameParticipation from '../models/GameParticipation.js';
import RoundConfirmation from '../models/RoundConfirmation.js';
import Spot from '../models/Spot.js';
import User from '../models/User.js';
import { applyEloForRound } from './eloService.js';
import { sendDisputeNotification } from './emailService.js';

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

// A round's result is final ("terminal") once it has left the Pending state,
// i.e. it is either Confirmed or Disputed. A Disputed round stays contested and
// never counts towards ELO, but it is final — there is no host correction.
function isTerminal(round) {
  return round.status !== 'Pending';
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
// dispute; here we read those responses and turn the round into Confirmed or
// Disputed, then apply ELO / finish the game. A round only becomes Disputed when
// at LEAST 2 players disputed it — a single lone dispute is not enough.
export async function autoConfirmExpiredRounds() {
  // TEST: review window shortened to 1 minute so we can click through the flow
  // without waiting a day. Set back to 24 * 60 * 60 * 1000 (24 h) before demo.
  const WINDOW_MS = 60 * 1000;
  const cutoff = new Date(Date.now() - WINDOW_MS);

  // Find all rounds that are Pending, finalized (not draft), and older than the window.
  const expiredRounds = await Round.find({
    isDraft: false,
    status: 'Pending',
    updatedAt: { $lte: cutoff },
  });

  // Collect the disputed round numbers per game, so we can send the host ONE
  // email after the window closes instead of one per dispute button press.
  const disputedRoundsByGame = {};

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

    // Count how many players disputed. A round only counts as Disputed when at
    // least 2 players disagree — one lone dispute does not void the result.
    const allConfirmations = await RoundConfirmation.find({ round: round._id });
    const disputeCount = allConfirmations.filter((c) => !c.isConfirmed).length;

    if (disputeCount >= 2) {
      // Contested result: mark it Disputed. It is final and never counts for ELO.
      await Round.findByIdAndUpdate(round._id, { status: 'Disputed' });
      // Remember this round number under its game for the host email below.
      const gameId = round.gameSession.toString();
      if (!disputedRoundsByGame[gameId]) {
        disputedRoundsByGame[gameId] = [];
      }
      disputedRoundsByGame[gameId].push(round.roundNumber);
    } else {
      // Nobody (or only one player) disputed → the result counts. ELO is applied
      // later, once the whole game is Finished (see finishGameIfDone).
      await Round.findByIdAndUpdate(round._id, {
        status: 'Confirmed',
        confirmedAt: new Date(),
      });
    }

    await finishGameIfDone(round.gameSession);
  }

  // Send each affected host ONE notification listing the disputed rounds.
  // Fire-and-forget: a failed email must not break loading games.
  for (const [gameId, roundNumbers] of Object.entries(disputedRoundsByGame)) {
    const [game, hostParticipation] = await Promise.all([
      GameSession.findById(gameId),
      GameParticipation.findOne({ gameSession: gameId, isHost: true }),
    ]);
    if (!game || !hostParticipation) continue;
    const host = await User.findById(hostParticipation.user).select('firstName email');
    if (!host) continue;
    roundNumbers.sort((a, b) => a - b);
    sendDisputeNotification(host, game, roundNumbers).catch(() => {});
  }
}
