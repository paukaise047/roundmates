import Round from "../models/Round.js";
import GameSession from "../models/GameSession.js";
import GameParticipation from "../models/GameParticipation.js";
import RoundResponse from "../models/RoundResponse.js";
import Spot from "../models/Spot.js";
import User from "../models/User.js";
import { applyEloForRound } from "./eloService.js";
import {
  sendReviewSummaryNotification,
  sendHostBannedNotification,
} from "./emailService.js";
import {
  NO_RESULTS_HOST_BAN_THRESHOLD,
  HOST_BAN_DURATION_MS,
} from "./hostLimit.js";

const NO_RESULTS_DEADLINE_MS = 15 * 60 * 1000;

// How many non-hosts must dispute a round before it can actually end up
// Unresolved (no ELO). A single dispute in the first review window still
// flags the round for the host to check — see autoConfirmExpiredRounds below.
const MIN_DISPUTES_TO_CONTEST = 2;

// Mark Full games as NoResultsSubmitted when the host hasn't submitted any
// rounds within the deadline after the scheduled start time.
//15 minutes is the deadline for testing; in production it should be 24 hours (24 * 60 * 60 * 1000).
export async function markNoResultsGames() {
  const cutoff = new Date(Date.now() - NO_RESULTS_DEADLINE_MS);

  // Find every game that is still Full and whose scheduled time is past the deadline.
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

      // Host abuse prevention: only counts for Elo games, since a missing
      // result there costs everyone their ELO change. Casual games have
      // nothing at stake, so a missed submission there doesn't count.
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

// Delete games that never filled up. A game is "Open" only while it has fewer than
// 4 players, so an Open game whose scheduledAt is in the past can never be played.
// We remove it and everything attached to it. Open games have no rounds yet (rounds
// are created only after a game is Full), so this mirrors the last-player teardown in
// leaveGame.js: participations -> session -> spot.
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

// A round's result is final ("terminal") once it reaches Confirmed or
// Unresolved. Every other phase (Draft, Review, Disputed, Recheck) still needs
// something to happen. A Confirmed round counts towards ELO; an Unresolved one
// stays contested and never does.
function isTerminal(round) {
  return round.phase === "Confirmed" || round.phase === "Unresolved";
}

// If every round of a game is terminal, mark the game as Finished and apply the
// ELO change for every round.
// Call this AFTER you have already saved the round's new status — it re-reads
// the rounds from the DB, so it sees your latest change.
export async function finishGameIfDone(gameSessionId) {
  const rounds = await Round.find({ gameSession: gameSessionId });
  const game = await GameSession.findById(gameSessionId);

  // Don't finish if a missing round was reported — the host still needs to act.
  if (game && game.missingRoundReported) return;

  if (rounds.every(isTerminal)) {
    await GameSession.findByIdAndUpdate(gameSessionId, { status: "Finished" });

    // The game is over → update everyone's ELO, but ONLY for rounds that ended
    // Confirmed. An Unresolved round stays contested and must not count towards
    // ELO. applyEloForRound also skips Casual games and never applies twice for
    // the same round.
    for (const round of rounds) {
      if (round.phase === "Confirmed") {
        await applyEloForRound(round._id);
      }
    }
  }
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
  // For DEMO: review window shortened to 2 minute so we can click through the flow
  // without waiting a day.
  const WINDOW_MS = 2 * 60 * 1000;
  const cutoff = new Date(Date.now() - WINDOW_MS);

  // Rounds whose review window (first or second) has closed.
  const expiredRounds = await Round.find({
    phase: { $in: ["Review", "Recheck"] },
    updatedAt: { $lte: cutoff },
  });

  // Collect the newly-disputed round numbers per game, so we can send the host
  // ONE email instead of one per dispute.
  const disputedRoundsByGame = {};

  for (const round of expiredRounds) {
    // Record an auto-confirm for every non-host who stayed quiet, so the DB keeps
    // one response per player.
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
