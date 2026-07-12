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

// Host must submit at least one round within 24h of the scheduled start.
const NO_RESULTS_DEADLINE_MS = 24 * 60 * 60 * 1000;

// How many non-hosts must dispute a round before it can actually end up unresolved (no ELO).
const MIN_DISPUTES_TO_CONTEST = 2;

// Mark Full games as NoResultsSubmitted when the host hasn't submitted any rounds within the deadline
export async function markNoResultsGames() {
  const cutoff = new Date(Date.now() - NO_RESULTS_DEADLINE_MS);

  const overdueSessions = await GameSession.find({
    status: "Full",
    scheduledAt: { $lte: cutoff },
  });

  for (const session of overdueSessions) {
    // Check whether the host submitted at least one non-draft round.
    const submittedRound = await Round.findOne({
      gameSession: session._id,
      phase: { $ne: "Draft" },
    });

    // No submission found → mark the game accordingly.
    if (!submittedRound) {
      await GameSession.findByIdAndUpdate(session._id, {
        status: "NoResultsSubmitted",
      });

      // Host abuse prevention -> only counts for Elo games
      if (session.gameType === "Elo") {
        const hostParticipation = await GameParticipation.findOne({
          gameSession: session._id,
          isHost: true,
        });
        if (hostParticipation) {
          const host = await User.findByIdAndUpdate(
            hostParticipation.user,
            { $inc: { noResultsSubmittedCount: 1 } },
            { returnDocument: "after" },
          );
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

// Delete games that never filled up.
export async function deleteExpiredOpenGames() {
  const now = new Date();

  // status "Open" = not full (fewer than 4 players); $lte: now = start time has passed.
  const expiredOpenGames = await GameSession.find({
    status: "Open",
    scheduledAt: { $lte: now },
  });

  for (const session of expiredOpenGames) {
    await GameParticipation.deleteMany({ gameSession: session._id });
    await GameSession.findByIdAndDelete(session._id);
    await Spot.findByIdAndDelete(session.spot);
  }
}

function isTerminal(round) {
  return round.phase === "Confirmed" || round.phase === "Unresolved";
}

// If every round of a game is terminal, mark the game as Finished and apply the ELO change for every round.
export async function finishGameIfDone(gameSessionId) {
  const rounds = await Round.find({ gameSession: gameSessionId });
  const game = await GameSession.findById(gameSessionId);

  // Don't finish if a missing round was reported
  if (game && game.missingRoundReported) return;

  if (rounds.every(isTerminal)) {
    await GameSession.findByIdAndUpdate(gameSessionId, { status: "Finished" });

    await applyEloForGame(gameSessionId);
  }
}

// DEMO ONLY: skip the review-window wait during a live presentation.
// A game's rounds normally resolve only once their review window (2 min here,
// 24 h in prod) has elapsed — see autoConfirmExpiredRounds below. This backdates
// the game's open rounds so that window reads as already closed, then runs the
// exact same resolver. Nothing about the real logic changes; we only remove the
// wait. Only rounds in an open window (Review/Recheck) are touched — a Disputed
// round is waiting on the host to correct it, not on a timer, so we leave it.
export async function demoAdvanceGame(gameSessionId) {
  // Far enough in the past to clear any review-window length (> 24h window).
  const longAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);

  // { timestamps: false } stops Mongoose from auto-refreshing updatedAt back to
  // "now" on this update — without it our backdate would be undone instantly.
  await Round.updateMany(
    { gameSession: gameSessionId, phase: { $in: ["Review", "Recheck"] } },
    { $set: { updatedAt: longAgo } },
    { timestamps: false },
  );

  // Run the normal resolver. It picks up the just-backdated rounds (their window
  // now reads as closed) and moves each one on exactly as it would in prod.
  await autoConfirmExpiredRounds();
}

// Resolve rounds whose review window has closed.
// Called lazily when a user loads their games. During the window non-hosts may
// dispute; here we read those responses and move the round on:
//   Review  → Confirmed (no dispute) or Disputed (1+ dispute; host may correct once).
//             A single dispute is enough here — it just flags the round for the
//             host to double-check, it doesn't cost anyone ELO by itself.
//   Recheck → Confirmed (fewer than MIN_DISPUTES_TO_CONTEST disputes) or
//             Unresolved (MIN_DISPUTES_TO_CONTEST+ disputes; final, no ELO).
//             A real majority is required here, so a single sore loser can't
//             unilaterally overrule the host's correction.
// A Disputed round the host never corrected in time is resolved the same way:
// Unresolved only if MIN_DISPUTES_TO_CONTEST+ people originally disputed it,
// otherwise it falls back to Confirmed with the original (uncorrected) score.
// One bundled email tells the host which rounds need correcting.
export async function autoConfirmExpiredRounds() {
  // Players have 24h to review (dispute/confirm) a round before it resolves.
  const WINDOW_MS = 24 * 60 * 60 * 1000;
  const cutoff = new Date(Date.now() - WINDOW_MS);

  // Rounds whose review window (first or second) has closed.
  const expiredRounds = await Round.find({
    phase: { $in: ["Review", "Recheck"] },
    updatedAt: { $lte: cutoff },
  });

  // Collect the newly-disputed round numbers so we send one email instead of one per dispute.
  const disputedRoundsByGame = {};

  for (const round of expiredRounds) {
    // Record an auto-confirm for every non-host who stayed quiet
    const nonHosts = await GameParticipation.find({
      gameSession: round.gameSession,
      isHost: false,
    });
    const existing = await RoundResponse.find({ round: round._id });
    const respondedUserIds = new Set(existing.map((c) => c.user.toString()));

    for (const participant of nonHosts) {
      if (!respondedUserIds.has(participant.user.toString())) {
        // Upsert (not create) on the unique {round,user} key: if two auto-confirm
        // passes ever overlap, this updates the existing row instead of throwing a
        // duplicate-key error. Matches how confirmRound writes responses.
        await RoundResponse.findOneAndUpdate(
          { round: round._id, user: participant.user },
          { isConfirmed: true, respondedAt: new Date() },
          { upsert: true },
        );
      }
    }

    // How many non-hosts disputed? In the first window (Review) any single
    // dispute is enough to flag the round for the host — cheap to raise, and
    // catches genuine mistakes even if only one player speaks up. In the
    // second window (Recheck) we require a real majority, so a single sore
    // loser can't unilaterally overrule the host's correction.
    const allResponses = await RoundResponse.find({ round: round._id });
    const disputeCount = allResponses.filter((c) => !c.isConfirmed).length;
    const wasDisputed =
      round.phase === "Review"
        ? disputeCount >= 1
        : disputeCount >= MIN_DISPUTES_TO_CONTEST;

    if (!wasDisputed) {
      // Accepted → counts for ELO once the whole game finishes.
      await Round.findByIdAndUpdate(round._id, {
        phase: "Confirmed",
        confirmedAt: new Date(),
      });
    } else if (round.phase === "Review") {
      // First dispute → the host may correct this round once.
      await Round.findByIdAndUpdate(round._id, { phase: "Disputed" });
      const gameId = round.gameSession.toString();
      if (!disputedRoundsByGame[gameId]) {
        disputedRoundsByGame[gameId] = [];
      }
      disputedRoundsByGame[gameId].push(round.roundNumber);
    } else {
      // Disputed again after the correction → final, contested, no ELO.
      await Round.findByIdAndUpdate(round._id, { phase: "Unresolved" });
    }

    await finishGameIfDone(round.gameSession);
  }

  // Host correction deadline: a Disputed round the host never corrected in
  // time. Nobody could respond while it sat in "Disputed" (confirmRound only
  // accepts responses during Review/Recheck), so the RoundResponses are still
  // the same ones that put it there in the first place — re-count them to
  // decide its fate the same way Recheck would: only a real majority
  // (MIN_DISPUTES_TO_CONTEST+) blocks ELO. A single unaddressed complaint
  // shouldn't cost everyone their ELO just because the host didn't react.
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

  // Missing-round report deadline: if the host never adds the round in time,
  // clear the flag so the game can finish instead of hanging in InReview.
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

  // Send each affected host ONE notification summarizing disputes and/or the
  // missing-round flag. Also include games that had no disputed rounds but do
  // have missingRoundReported set.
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
    // Only send if there is something to tell the host about.
    if (roundNumbers.length === 0 && !game.missingRoundReported) continue;
    // Start the host's correction deadline now — this is the first moment the
    // host can act (review window just closed).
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
