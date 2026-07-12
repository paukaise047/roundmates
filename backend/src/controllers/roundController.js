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
// The host saves all rounds for a game at once.
//   isDraft: true  → "Save draft": rounds stay in phase 'Draft', nobody else responds.
//   isDraft: false → "Enter results": rounds open for review ('Review'), or, when the
//                    host is correcting disputed rounds, re-open as 'Recheck'.
// Casual games skip the review window and are 'Confirmed' immediately.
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
    // Saving a draft is only allowed on the very first entry (no rounds yet, or
    // still only drafts).
    if (isDraft && existingRounds.length > 0 && !onlyDrafts) {
      return res.status(403).json({
        message: "Cannot save as draft after results were submitted.",
      });
    }
    // Results exist and there is nothing to fix (no disputes, no drafts, no reported missing round)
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
    //   Correcting (some Disputed): replace only disputed rounds, keep the already-confirmed ones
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

    // Resolve each incoming round's number once, up front — a round without
    // an explicit roundNumber falls back to its position in the array. Doing
    // this here, instead of separately in the validation loop and the
    // creation step below, guarantees both agree on the same number. Before
    // this, an omitted roundNumber could validate against one number but
    // get filtered against a different one, silently dropping the round.
    const numberedRounds = rounds.map((round, index) => ({
      ...round,
      roundNumber: round.roundNumber ?? index + 1,
    }));

    // Validate players and scores on final submit (not on drafts) BEFORE
    // touching the database. We skip rounds we kept (their scores were
    // already accepted). Any 400 below must happen before the deleteMany
    // calls further down, otherwise a rejected request would still have
    // permanently deleted the rounds it was rejecting.
    if (!isDraft) {
      // The exact set of this game's participant ids. A round's 4 slots must be
      // filled with exactly these ids (no strangers, no repeats) — otherwise a
      // malicious host could hand ELO to (or take it from) an arbitrary user via
      // eloService.applyDeltaToPlayers.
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

        // The 4 ids across both teams must be exactly the game's participants,
        // each appearing once (Set dedupes, so a shrunk size means a repeat).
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

    // Only now, once every incoming round has passed validation, do we touch
    // the database: delete the rounds we're replacing, plus their teams and
    // responses. Nothing above this point can fail anymore.
    const replaceIds = roundsToReplace.map((r) => r._id);
    const replaceTeamIds = roundsToReplace.flatMap((r) => r.teams);
    await RoundResponse.deleteMany({ round: { $in: replaceIds } });
    await Team.deleteMany({ _id: { $in: replaceTeamIds } });
    await Round.deleteMany({ _id: { $in: replaceIds } });

    const now = new Date();

    // The phase every newly created round starts in.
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

    // Look up each Disputed round by its number, so a Recheck round created
    // below can tell whether the host actually changed its score or just
    // resubmitted it as-is (see wasCorrected below).
    const disputedByNumber = new Map(
      roundsToReplace.map((r) => [r.roundNumber, r]),
    );

    const saved = await Promise.all(
      numberedRounds
        .filter((round) => !keptNumbers.has(round.roundNumber))
        .map(async (round) => {
          // Create the two teams for this round. A draft round may have an
          // empty slot (player not picked yet) —> filter those out, since an
          // empty string isn't a valid player id and would crash Team.create.
          const teamA = await Team.create({
            side: "A",
            players: (round.teamA ?? []).filter(Boolean),
          });
          const teamB = await Team.create({
            side: "B",
            players: (round.teamB ?? []).filter(Boolean),
          });

          // Only meaningful for a Recheck round that's actually replacing a
          // Disputed round (not a brand-new round the host is adding) — undefined
          // otherwise, so no badge is shown for rounds that were never disputed.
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

    // Rounds we meant to replace but that never came back as a new round —
    // the host deleted them instead of correcting them.
    const savedNumbers = new Set(saved.map((r) => r.roundNumber));
    const deletedRoundNumbers = roundsToReplace
      .map((r) => r.roundNumber)
      .filter((n) => !savedNumbers.has(n));

    // Clear the missing-round flag before finishGameIfDone runs below —
    // finishGameIfDone re-reads the flag from the DB and bails out while
    // it's still true, so clearing it after would leave the game stuck
    // "InReview" even once nothing else needs review.
    if (isCorrection && game.missingRoundReported) {
      await GameSession.findByIdAndUpdate(gameId, {
        missingRoundReported: false,
        missingRoundComment: "",
        missingRoundReportedAt: null,
        missingRoundReportedBy: [],
      });
    }

    if (newPhase === "Confirmed") {
      // Casual submit: every round is settled, close the game and record stats.
      await finishGameIfDone(gameId);
    } else if (newPhase === "Review" || newPhase === "Recheck") {
      // A correction can delete a disputed round outright (submit it without
      // a replacement) instead of fixing it. If nothing is actually left to
      // review, don't open a review window that never closes — nothing would
      // ever call finishGameIfDone for this game again, so it would stay
      // "InReview" forever. Finish it right away instead.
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

    // Tell the non-hosts what happened. First submit → "results are in, review them".
    // Correction → "the host corrected disputed rounds, review again".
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

    // Every check below relies on JS truthy/falsy rules (!isConfirmed,
    // isConfirmed ? ... : ...), which only agree with "confirmed or
    // disputed" when isConfirmed is a real boolean — an omitted field
    // (undefined) would otherwise read as a dispute, and a non-boolean
    // truthy value like the string "false" would read as a confirm.
    if (typeof isConfirmed !== "boolean") {
      return res
        .status(400)
        .json({ message: "isConfirmed must be true or false." });
    }

    const round = await Round.findById(roundId);
    if (!round) return res.status(404).json({ message: "Round not found" });

    // Only a non-host participant of this round's game may confirm/dispute it.
    // The host already submitted the result and responds by correcting it via
    // saveRounds, not through this endpoint.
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

    // A dispute in the first window (Review) must include a valid proposed score.
    // In the second window (Recheck) the player can only dispute without a proposal.
    if (!isConfirmed && round.phase === "Review") {
      const scoreError = validateSpikeballScore(
        proposedScoreTeamA,
        proposedScoreTeamB,
      );
      if (scoreError) {
        return res.status(400).json({ message: scoreError });
      }
      // Proposing the exact current score isn't a dispute — it wouldn't change
      // anything, so reject it here too (the frontend already blocks this).
      if (
        Number(proposedScoreTeamA) === round.scoreTeamA &&
        Number(proposedScoreTeamB) === round.scoreTeamB
      ) {
        return res.status(400).json({
          message: "Proposed score must be different from the current result.",
        });
      }
    }

    // Record the response. When disputing we store the proposal + comment; when
    // confirming (or undoing a dispute) we clear them. The round itself is only
    // resolved later, once its window closes (autoConfirmExpiredRounds), so every
    // player has the full window to react.
    // upsert: true means "insert if not found"; new: true returns the updated doc.
    const response = await RoundResponse.findOneAndUpdate(
      { round: roundId, user: req.userId },
      {
        isConfirmed,
        respondedAt: new Date(),
        // In the Recheck window players can only dispute without a proposal,
        // so proposedScore fields stay null. In the Review window they are required.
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

    // Load every response for these rounds, with the responder's name. We use
    // it for two things: this user's own state (myResponse) AND the list of
    // disputes (proposals + comments), which is shown to ALL players.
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
        // Keep the current user's OWN dispute (proposed score + comment) so we
        // can always show it back to them — even while the window is open and
        // everyone else's disputes are still hidden below. Seeing your own
        // dispute can't cause the free-riding the hideDisputes rule prevents.
        if (!r.isConfirmed) {
          myDisputeByRound[key] = {
            proposedScoreTeamA: r.proposedScoreTeamA,
            proposedScoreTeamB: r.proposedScoreTeamB,
            comment: r.comment,
          };
        }
      }
      // A dispute (isConfirmed false) carries the player's proposed score.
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
      // The window is still open while the round is in Review or Recheck.
      // Hide disputes from EVERYONE (host and non-hosts alike) until it closes.
      // For the host this stops them reacting before every player has had
      // their full window to respond. For non-hosts it stops them free-riding
      // on someone else's dispute ("oh, X already disputed, I don't need to") —
      // each player has to decide on their own, since they can't see what
      // anyone else proposed until the window is over.
      const windowOpenForRound =
        round.phase === "Review" || round.phase === "Recheck";
      const hideDisputes = windowOpenForRound;

      return {
        id: round._id,
        roundNumber: round.roundNumber,
        scoreTeamA: round.scoreTeamA,
        scoreTeamB: round.scoreTeamB,
        phase: round.phase,
        // Recheck round only: whether the host actually changed the score
        // when correcting the Disputed round it replaced. null for every
        // other phase, or for a brand-new round added during a correction.
        wasCorrected: round.wasCorrected ?? null,
        // The current user's own response: true = confirmed, false = disputed,
        // null = hasn't responded yet. (?? null turns "undefined" into null.)
        myResponse: myResponseByRound[round._id.toString()] ?? null,
        // The current user's OWN dispute (proposed score + comment), or null.
        // Always sent — unlike `disputes` below, it's never hidden, so a player
        // can re-read what they proposed while the window is still open.
        myDispute: myDisputeByRound[round._id.toString()] ?? null,
        // Every dispute on this round, visible to everyone once the review
        // window is closed (see hideDisputes above).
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
// A non-host flags that a round is missing. This prevents the game from
// finishing until the host adds it. missingRoundReported itself stays one
// game-wide flag, but we also track WHO reported (missingRoundReportedBy) so
// each non-host can still file their own report even after someone else did.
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

    // Different players can flag different missing rounds, so append rather
    // than overwrite — otherwise a second report would silently erase the
    // first one's comment. Prefix with the reporter's name so the host (and
    // anyone else reading it) can tell who said what.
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
      // $addToSet instead of $push: adds req.userId only if it isn't already
      // in the array, so undoing/retrying never lists the same player twice.
      $addToSet: { missingRoundReportedBy: req.userId },
    });
    // Return the combined, name-prefixed comment so the reporter's banner can
    // show the exact same text immediately, without waiting for a games refetch.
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
