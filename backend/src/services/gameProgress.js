import Round from "../models/Round.js";
import GameSession from "../models/GameSession.js";
import GameParticipation from "../models/GameParticipation.js";
import RoundResponse from "../models/RoundResponse.js";
import Spot from "../models/Spot.js";
import User from "../models/User.js";
import { applyEloForGame } from "./eloService.js";
import {
  sendReviewSummaryNotification,
  sendHostBannedNotification,
} from "./emailService.js";
import {
  NO_RESULTS_HOST_BAN_THRESHOLD,
  HOST_BAN_DURATION_MS,
} from "./hostLimit.js";

// Deadline for the host to submit the first round.
const NO_RESULTS_DEADLINE_MS = 24 * 60 * 60 * 1000;

// Disputes needed before a round ends up unresolved (no ELO).
const MIN_DISPUTES_TO_CONTEST = 2;

// Mark overdue Full games as NoResultsSubmitted.
export async function markNoResultsGames() {
  // Full games whose start was more than 24h ago.
  const cutoff = new Date(Date.now() - NO_RESULTS_DEADLINE_MS);

  const overdueSessions = await GameSession.find({
    status: "Full",
    scheduledAt: { $lte: cutoff },
  });

  for (const session of overdueSessions) {
    // Look for at least one non-draft round.
    const submittedRound = await Round.findOne({
      gameSession: session._id,
      phase: { $ne: "Draft" },
    });

    // Nothing submitted → mark the game.
    if (!submittedRound) {
      await GameSession.findByIdAndUpdate(session._id, {
        status: "NoResultsSubmitted",
      });

      // Give the host a strike (Elo games only).
      if (session.gameType === "Elo") {
        const hostParticipation = await GameParticipation.findOne({
          gameSession: session._id,
          isHost: true,
        });
        if (hostParticipation) {
          const host = await User.findByIdAndUpdate(
            hostParticipation.user,
            { $inc: { noResultsSubmittedCount: 1 } },
            { returnDocument: "after", projection: { profilePicture: 0 } },
          );
          // Too many strikes → temporarily ban the host.
          if (
            host &&
            host.noResultsSubmittedCount >= NO_RESULTS_HOST_BAN_THRESHOLD
          ) {
            const bannedUntil = new Date(Date.now() + HOST_BAN_DURATION_MS);
            host.hostBannedUntil = bannedUntil;
            host.noResultsSubmittedCount = 0;
            await host.save();
            sendHostBannedNotification(host, bannedUntil).catch(() => {});
          }
        }
      }
    }
  }
}

// Delete Open games whose start time passed before they filled up.
export async function deleteExpiredOpenGames() {
  const now = new Date();

  const expiredOpenGames = await GameSession.find({
    status: "Open",
    scheduledAt: { $lte: now },
  });

  // Remove the session, its participations and its spot.
  for (const session of expiredOpenGames) {
    await GameParticipation.deleteMany({ gameSession: session._id });
    await GameSession.findByIdAndDelete(session._id);
    await Spot.findByIdAndDelete(session.spot);
  }
}

function isTerminal(round) {
  return round.phase === "Confirmed" || round.phase === "Unresolved";
}

// Finish the game and apply ELO once all rounds are terminal.
export async function finishGameIfDone(gameSessionId) {
  const rounds = await Round.find({ gameSession: gameSessionId });
  const game = await GameSession.findById(gameSessionId);

  // Wait while a missing round is still reported.
  if (game && game.missingRoundReported) return;

  // All rounds terminal → finish and hand out ELO.
  if (rounds.every(isTerminal)) {
    await GameSession.findByIdAndUpdate(gameSessionId, { status: "Finished" });

    await applyEloForGame(gameSessionId);
  }
}

// DEMO ONLY: skip the review-window wait during a live presentation.
export async function demoAdvanceGame(gameSessionId) {
  // Backdate rounds past any review window.
  const longAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);

  // timestamps: false keeps Mongoose from resetting updatedAt.
  await Round.updateMany(
    { gameSession: gameSessionId, phase: { $in: ["Review", "Recheck"] } },
    { $set: { updatedAt: longAgo } },
    { timestamps: false },
  );

  await autoConfirmExpiredRounds();
}

// Resolve rounds whose review window has closed (called lazily on game load).
export async function autoConfirmExpiredRounds() {
  // Rounds older than this window are due for resolution.
  const WINDOW_MS = 24 * 60 * 60 * 1000;
  const cutoff = new Date(Date.now() - WINDOW_MS);

  // Review/Recheck rounds whose window has closed.
  const expiredRounds = await Round.find({
    phase: { $in: ["Review", "Recheck"] },
    updatedAt: { $lte: cutoff },
  });

  // Disputed round numbers per game, for one bundled email.
  const disputedRoundsByGame = {};

  for (const round of expiredRounds) {
    // Auto-confirm every non-host who stayed quiet.
    const nonHosts = await GameParticipation.find({
      gameSession: round.gameSession,
      isHost: false,
    });
    const existing = await RoundResponse.find({ round: round._id });
    const respondedUserIds = new Set(existing.map((c) => c.user.toString()));

    for (const participant of nonHosts) {
      if (!respondedUserIds.has(participant.user.toString())) {
        // Upsert on the unique {round,user} key.
        await RoundResponse.findOneAndUpdate(
          { round: round._id, user: participant.user },
          { isConfirmed: true, respondedAt: new Date() },
          { upsert: true },
        );
      }
    }

    // Count disputes (Review needs 1, Recheck needs a majority).
    const allResponses = await RoundResponse.find({ round: round._id });
    const disputeCount = allResponses.filter((c) => !c.isConfirmed).length;
    const wasDisputed =
      round.phase === "Review"
        ? disputeCount >= 1
        : disputeCount >= MIN_DISPUTES_TO_CONTEST;

    if (!wasDisputed) {
      // No dispute → confirm the round.
      await Round.findByIdAndUpdate(round._id, {
        phase: "Confirmed",
        confirmedAt: new Date(),
      });
    } else if (round.phase === "Review") {
      // First dispute → hand back to the host for one correction.
      await Round.findByIdAndUpdate(round._id, { phase: "Disputed" });
      const gameId = round.gameSession.toString();
      if (!disputedRoundsByGame[gameId]) {
        disputedRoundsByGame[gameId] = [];
      }
      disputedRoundsByGame[gameId].push(round.roundNumber);
    } else {
      // Disputed again → final, no ELO.
      await Round.findByIdAndUpdate(round._id, { phase: "Unresolved" });
    }

    await finishGameIfDone(round.gameSession);
  }

  // Disputed rounds the host never corrected in time → resolve like Recheck.
  const expiredDisputes = await Round.find({
    phase: "Disputed",
    updatedAt: { $lte: cutoff },
  });
  for (const round of expiredDisputes) {
    const responses = await RoundResponse.find({ round: round._id });
    const disputeCount = responses.filter((c) => !c.isConfirmed).length;
    const newPhase =
      disputeCount >= MIN_DISPUTES_TO_CONTEST ? "Unresolved" : "Confirmed";
    await Round.findByIdAndUpdate(round._id, {
      phase: newPhase,
      confirmedAt: newPhase === "Confirmed" ? new Date() : undefined,
    });
    await finishGameIfDone(round.gameSession);
  }

  // Missing-round reports the host ignored → clear the flag so the game finishes.
  const expiredReports = await GameSession.find({
    missingRoundReported: true,
    missingRoundReportedAt: { $lte: cutoff },
  });
  for (const game of expiredReports) {
    await GameSession.findByIdAndUpdate(game._id, {
      missingRoundReported: false,
      missingRoundComment: "",
      missingRoundReportedAt: null,
      missingRoundReportedBy: [],
    });
    await finishGameIfDone(game._id);
  }

  // Send one summary email per affected host (disputes and/or missing round).
  const affectedGameIds = new Set(Object.keys(disputedRoundsByGame));
  for (const round of expiredRounds) {
    affectedGameIds.add(round.gameSession.toString());
  }

  for (const gameId of affectedGameIds) {
    const [game, hostParticipation] = await Promise.all([
      GameSession.findById(gameId),
      GameParticipation.findOne({ gameSession: gameId, isHost: true }),
    ]);
    if (!game || !hostParticipation) continue;
    const roundNumbers = disputedRoundsByGame[gameId] || [];
    // Skip if there is nothing to tell the host.
    if (roundNumbers.length === 0 && !game.missingRoundReported) continue;
    // Start the host's correction deadline now.
    if (game.missingRoundReported && !game.missingRoundReportedAt) {
      await GameSession.findByIdAndUpdate(gameId, {
        missingRoundReportedAt: new Date(),
      });
    }
    const host = await User.findById(hostParticipation.user).select(
      "firstName email",
    );
    if (!host) continue;
    roundNumbers.sort((a, b) => a - b);
    sendReviewSummaryNotification(host, game, roundNumbers).catch(() => {});
  }
}
