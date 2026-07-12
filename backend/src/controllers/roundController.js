import Round from "../models/Round.js";
import Team from "../models/Team.js";
import GameParticipation from "../models/GameParticipation.js";
import RoundResponse from "../models/RoundResponse.js";
import GameSession from "../models/GameSession.js";
import User from "../models/User.js";
import { finishGameIfDone } from "../services/gameProgress.js";
import {
  sendCorrectionNotification,
  sendResultsSubmittedNotification,
} from "../services/emailService.js";
import { validateSpikeballScore } from "../utils/validators.js";
import { stripHtml } from "../utils/sanitize.js";

// POST /api/games/:gameId/rounds
// The host saves all rounds at once.
//   isDraft: true  → 'Draft', nobody else responds.
//   isDraft: false → opens for 'Review', or 'Recheck' when correcting disputes.
// Casual games skip review and go straight to 'Confirmed'.
export async function saveRounds(req, res) {
  try {
    const { gameId } = req.params;
    const { isDraft = true, rounds } = req.body;

    // Only the host of this game may enter rounds.
    const participation = await GameParticipation.findOne({
      gameSession: gameId,
      user: req.userId,
    });

    if (!participation || !participation.isHost) {
      return res
        .status(403)
        .json({ message: "You are not part of this game or not the host" });
    }

    const existingRounds = await Round.find({ gameSession: gameId });
    const game = await GameSession.findById(gameId);
    if (!game) {
      return res.status(404).json({ message: "Game not found." });
    }
    const windowOpen = existingRounds.some(
      (r) => r.phase === "Review" || r.phase === "Recheck",
    );
    const hasDisputed = existingRounds.some((r) => r.phase === "Disputed");
    const onlyDrafts = existingRounds.every((r) => r.phase === "Draft");

    // A review window is still open → the host must wait for it to close.
    if (windowOpen) {
      return res.status(403).json({
        message: "Waiting for players to respond. You cannot save yet.",
      });
    }
    // Drafts are only allowed on the first entry (no rounds yet, or only drafts).
    if (isDraft && existingRounds.length > 0 && !onlyDrafts) {
      return res.status(403).json({
        message: "Cannot save as draft after results were submitted.",
      });
    }
    // Results exist and there's nothing left to fix.
    if (
      existingRounds.length > 0 &&
      !hasDisputed &&
      !onlyDrafts &&
      !game.missingRoundReported
    ) {
      return res
        .status(403)
        .json({ message: "These results are final and cannot be changed." });
    }

    // Which rounds get replaced by the host's new input?
    //   Correcting (some Disputed): replace only disputed rounds, keep confirmed ones.
    //   First time (all Draft): replace every round.
    const isCorrection = !isDraft && (hasDisputed || game.missingRoundReported);
    const roundsToReplace = hasDisputed
      ? existingRounds.filter((r) => r.phase === "Disputed")
      : onlyDrafts
        ? existingRounds
        : [];
    const keptNumbers = new Set(
      existingRounds
        .filter((r) => !roundsToReplace.includes(r))
        .map((r) => r.roundNumber),
    );

    // Resolve each round's number once, up front (falling back to its array
    // position), so validation and creation below agree on the same number.
    const numberedRounds = rounds.map((round, index) => ({
      ...round,
      roundNumber: round.roundNumber ?? index + 1,
    }));

    // Validate on final submit (not drafts) BEFORE touching the DB, so a 400
    // can't leave already-deleted rounds behind. Kept rounds are skipped.
    if (!isDraft) {
      // A round's 4 slots must be exactly this game's participants (no
      // strangers, no repeats) — otherwise a host could hand ELO to any user.
      const allParticipations = await GameParticipation.find({
        gameSession: gameId,
      }).select("user");
      const participantIds = new Set(
        allParticipations.map((p) => p.user.toString()),
      );

      for (const round of numberedRounds) {
        if (keptNumbers.has(round.roundNumber)) continue;
        if (
          !round.teamA ||
          round.teamA.length !== 2 ||
          round.teamA.some((id) => !id)
        ) {
          return res
            .status(400)
            .json({ message: "Each team must have 2 players." });
        }
        if (
          !round.teamB ||
          round.teamB.length !== 2 ||
          round.teamB.some((id) => !id)
        ) {
          return res
            .status(400)
            .json({ message: "Each team must have 2 players." });
        }

        const roundPlayerIds = [...round.teamA, ...round.teamB];
        const roundPlayerSet = new Set(roundPlayerIds);
        const matchesParticipants =
          roundPlayerSet.size === roundPlayerIds.length &&
          roundPlayerSet.size === participantIds.size &&
          [...roundPlayerSet].every((id) => participantIds.has(id));
        if (!matchesParticipants) {
          return res.status(400).json({
            message: "Round players must be exactly this game's participants.",
          });
        }

        const scoreError = validateSpikeballScore(
          round.scoreTeamA,
          round.scoreTeamB,
        );
        if (scoreError) {
          return res.status(400).json({ message: scoreError });
        }
      }
    }

    // Validation passed → delete the rounds we're replacing, plus their teams
    // and responses.
    const replaceIds = roundsToReplace.map((r) => r._id);
    const replaceTeamIds = roundsToReplace.flatMap((r) => r.teams);
    await RoundResponse.deleteMany({ round: { $in: replaceIds } });
    await Team.deleteMany({ _id: { $in: replaceTeamIds } });
    await Round.deleteMany({ _id: { $in: replaceIds } });

    const now = new Date();

    let newPhase;
    if (isDraft) {
      newPhase = "Draft";
    } else if (game.gameType === "Casual") {
      newPhase = "Confirmed"; // Casual skips the review window.
    } else if (isCorrection) {
      newPhase = "Recheck"; // final review window after a correction.
    } else {
      newPhase = "Review"; // first review window.
    }

    // Index Disputed rounds by number so a Recheck round can tell whether the
    // host changed its score (see wasCorrected).
    const disputedByNumber = new Map(
      roundsToReplace.map((r) => [r.roundNumber, r]),
    );

    const saved = await Promise.all(
      numberedRounds
        .filter((round) => !keptNumbers.has(round.roundNumber))
        .map(async (round) => {
          // Create the two teams. A draft round may have empty slots (player
          // not picked yet) — filter them out, they'd crash Team.create.
          const teamA = await Team.create({
            side: "A",
            players: (round.teamA ?? []).filter(Boolean),
          });
          const teamB = await Team.create({
            side: "B",
            players: (round.teamB ?? []).filter(Boolean),
          });

          // Only set for a Recheck round replacing a Disputed one — undefined
          // otherwise, so no badge shows for rounds that were never disputed.
          const disputedRound = disputedByNumber.get(round.roundNumber);
          const wasCorrected =
            newPhase === "Recheck" && disputedRound
              ? disputedRound.scoreTeamA !== round.scoreTeamA ||
                disputedRound.scoreTeamB !== round.scoreTeamB
              : undefined;

          return Round.create({
            gameSession: gameId,
            roundNumber: round.roundNumber,
            scoreTeamA: round.scoreTeamA,
            scoreTeamB: round.scoreTeamB,
            teams: [teamA._id, teamB._id],
            phase: newPhase,
            confirmedAt: newPhase === "Confirmed" ? now : undefined,
            wasCorrected,
          });
        }),
    );

    // Rounds we meant to replace that never came back — host deleted them.
    const savedNumbers = new Set(saved.map((r) => r.roundNumber));
    const deletedRoundNumbers = roundsToReplace
      .map((r) => r.roundNumber)
      .filter((n) => !savedNumbers.has(n));

    // Clear the missing-round flag before finishGameIfDone runs below — it
    // re-reads the flag and bails while true, so clearing it after would
    // leave the game stuck "InReview".
    if (isCorrection && game.missingRoundReported) {
      await GameSession.findByIdAndUpdate(gameId, {
        missingRoundReported: false,
        missingRoundComment: "",
        missingRoundReportedAt: null,
        missingRoundReportedBy: [],
      });
    }

    if (newPhase === "Confirmed") {
      await finishGameIfDone(gameId);
    } else if (newPhase === "Review" || newPhase === "Recheck") {
      // A correction can delete a disputed round instead of fixing it. If
      // nothing is left to review, finish now instead of opening a window that
      // never closes (nothing would call finishGameIfDone again → stuck).
      const stillNeedsReview = await Round.exists({
        gameSession: gameId,
        phase: { $in: ["Draft", "Review", "Disputed", "Recheck"] },
      });
      if (stillNeedsReview) {
        await GameSession.findByIdAndUpdate(gameId, { status: "InReview" });
      } else {
        await finishGameIfDone(gameId);
      }
    }

    // Notify non-hosts: first submit → "results are in"; correction →
    // "host corrected disputed rounds, review again".
    if (newPhase === "Review" || isCorrection) {
      const nonHostParticipations = await GameParticipation.find({
        gameSession: gameId,
        isHost: false,
      });
      const [host, nonHostUsers] = await Promise.all([
        User.findById(req.userId).select("firstName lastName"),
        User.find({
          _id: { $in: nonHostParticipations.map((p) => p.user) },
        }).select("firstName email"),
      ]);
      if (isCorrection) {
        sendCorrectionNotification(
          nonHostUsers,
          host,
          game,
          deletedRoundNumbers,
        ).catch(() => {});
      } else {
        sendResultsSubmittedNotification(nonHostUsers, host, game).catch(
          () => {},
        );
      }
    }

    res.status(201).json(saved);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to save rounds" });
  }
}

export async function confirmRound(req, res) {
  try {
    const { roundId } = req.params;
    const { isConfirmed, proposedScoreTeamA, proposedScoreTeamB, comment } =
      req.body;

    // Checks below rely on truthy/falsy, which only mean "confirmed vs
    // disputed" for a real boolean — an omitted field would read as a dispute,
    // and the string "false" would read as a confirm.
    if (typeof isConfirmed !== "boolean") {
      return res
        .status(400)
        .json({ message: "isConfirmed must be true or false." });
    }

    const round = await Round.findById(roundId);
    if (!round) return res.status(404).json({ message: "Round not found" });

    // Only a non-host participant may confirm/dispute — the host responds by
    // correcting via saveRounds, not here.
    const participation = await GameParticipation.findOne({
      gameSession: round.gameSession,
      user: req.userId,
    });
    if (!participation || participation.isHost) {
      return res
        .status(403)
        .json({ message: "You are not a participant of this game." });
    }

    // Players can only respond while a review window is open (Review or Recheck).
    if (round.phase !== "Review" && round.phase !== "Recheck") {
      return res
        .status(403)
        .json({ message: "This round is not open for responses." });
    }

    // A Review dispute needs a valid proposed score; a Recheck dispute has none.
    if (!isConfirmed && round.phase === "Review") {
      const scoreError = validateSpikeballScore(
        proposedScoreTeamA,
        proposedScoreTeamB,
      );
      if (scoreError) {
        return res.status(400).json({ message: scoreError });
      }
      // Proposing the exact current score isn't a dispute — reject it (the
      // frontend already blocks this).
      if (
        Number(proposedScoreTeamA) === round.scoreTeamA &&
        Number(proposedScoreTeamB) === round.scoreTeamB
      ) {
        return res.status(400).json({
          message: "Proposed score must be different from the current result.",
        });
      }
    }

    // Store the response only — the round is resolved later when its window
    // closes (autoConfirmExpiredRounds), so everyone gets the full window.
    const response = await RoundResponse.findOneAndUpdate(
      { round: roundId, user: req.userId },
      {
        isConfirmed,
        respondedAt: new Date(),
        // Recheck disputes carry no proposal (stays null); Review disputes require one.
        proposedScoreTeamA:
          !isConfirmed && proposedScoreTeamA != null
            ? Number(proposedScoreTeamA)
            : null,
        proposedScoreTeamB:
          !isConfirmed && proposedScoreTeamB != null
            ? Number(proposedScoreTeamB)
            : null,
        comment: isConfirmed ? null : stripHtml(comment),
      },
      { upsert: true, new: true },
    );

    res.status(201).json(response);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to save round response" });
  }
}

export async function getRounds(req, res) {
  try {
    const { gameId } = req.params;

    const participation = await GameParticipation.findOne({
      gameSession: gameId,
      user: req.userId,
    });
    if (!participation) {
      return res
        .status(403)
        .json({ message: "You are not part of this game." });
    }

    const rawRounds = await Round.find({ gameSession: gameId })
      .sort({ roundNumber: 1 })
      .populate({
        path: "teams",
        populate: { path: "players", select: "firstName lastName" },
      });

    const roundIds = rawRounds.map((r) => r._id);

    // All responses for these rounds — used for both this user's own state
    // and the dispute list shown to everyone.
    const responses = await RoundResponse.find({
      round: { $in: roundIds },
    }).populate("user", "firstName lastName");

    const myResponseByRound = {};
    const myDisputeByRound = {};
    const disputesByRound = {};
    responses.forEach((r) => {
      const key = r.round.toString();
      if (r.user._id.toString() === req.userId) {
        myResponseByRound[key] = r.isConfirmed;
        // Keep the user's own dispute so we can always show it back to them,
        // even while everyone else's is still hidden.
        if (!r.isConfirmed) {
          myDisputeByRound[key] = {
            proposedScoreTeamA: r.proposedScoreTeamA,
            proposedScoreTeamB: r.proposedScoreTeamB,
            comment: r.comment,
          };
        }
      }
      if (!r.isConfirmed) {
        if (!disputesByRound[key]) disputesByRound[key] = [];
        disputesByRound[key].push({
          firstName: r.user.firstName,
          lastName: r.user.lastName,
          proposedScoreTeamA: r.proposedScoreTeamA,
          proposedScoreTeamB: r.proposedScoreTeamB,
          comment: r.comment,
        });
      }
    });

    const rounds = rawRounds.map((round) => {
      // Hide disputes from everyone while the window is open: the host can't
      // react early, and players can't free-ride on someone else's dispute —
      // each has to decide on their own before the window closes.
      const hideDisputes =
        round.phase === "Review" || round.phase === "Recheck";

      return {
        id: round._id,
        roundNumber: round.roundNumber,
        scoreTeamA: round.scoreTeamA,
        scoreTeamB: round.scoreTeamB,
        phase: round.phase,
        // Recheck only: did the host change the score when correcting? null otherwise.
        wasCorrected: round.wasCorrected ?? null,
        // This user's response: true = confirmed, false = disputed, null = no response.
        myResponse: myResponseByRound[round._id.toString()] ?? null,
        // This user's own dispute — always sent, never hidden.
        myDispute: myDisputeByRound[round._id.toString()] ?? null,
        // Every dispute, only once the window is closed (see hideDisputes).
        disputes: hideDisputes
          ? []
          : (disputesByRound[round._id.toString()] ?? []),
        teamA: round.teams
          .find((team) => team.side === "A")
          ?.players.map((player) => ({
            id: player._id,
            firstName: player.firstName,
            lastName: player.lastName,
          })),
        teamB: round.teams
          .find((team) => team.side === "B")
          ?.players.map((player) => ({
            id: player._id,
            firstName: player.firstName,
            lastName: player.lastName,
          })),
      };
    });

    res.status(200).json(rounds);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load rounds" });
  }
}

// POST /api/games/:gameId/report-missing-round
// A non-host flags a missing round, blocking the game from finishing until the
// host adds it. missingRoundReported is a single flag, but we also track who
// reported so each non-host can file their own report.
export async function reportMissingRound(req, res) {
  try {
    const { gameId } = req.params;
    const { comment } = req.body;

    const participation = await GameParticipation.findOne({
      gameSession: gameId,
      user: req.userId,
    });
    if (!participation || participation.isHost) {
      return res
        .status(403)
        .json({ message: "Only non-hosts can report a missing round" });
    }

    const game = await GameSession.findById(gameId);
    if (!game || game.status !== "InReview") {
      return res
        .status(403)
        .json({ message: "Results are not open for review" });
    }

    // A report is only allowed while the first review window is open
    const reviewRoundOpen = await Round.exists({
      gameSession: gameId,
      phase: "Review",
    });
    if (!reviewRoundOpen) {
      return res
        .status(403)
        .json({ message: "The review window for reporting has closed." });
    }

    // Append rather than overwrite so a second report doesn't erase the first,
    // and prefix with the reporter's name so the host can tell who said what.
    const reporter = await User.findById(req.userId).select(
      "firstName lastName",
    );
    const reporterName = reporter
      ? `${reporter.firstName} ${reporter.lastName}`
      : "A player";
    const newComment = `${reporterName}: ${stripHtml(comment)}`;
    const combinedComment = game.missingRoundComment
      ? `${game.missingRoundComment}\n---\n${newComment}`
      : newComment;

    await GameSession.findByIdAndUpdate(gameId, {
      $set: {
        missingRoundReported: true,
        missingRoundComment: combinedComment,
      },
      // $addToSet so retrying never lists the same player twice.
      $addToSet: { missingRoundReportedBy: req.userId },
    });
    // Return the combined comment so the reporter's banner updates immediately.
    res
      .status(201)
      .json({
        message: "Missing round reported",
        missingRoundComment: combinedComment,
      });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to report missing round",
    });
  }
}
