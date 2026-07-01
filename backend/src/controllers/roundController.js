import Round from '../models/Round.js';
import Team from '../models/Team.js';
import GameParticipation from '../models/GameParticipation.js';
import RoundConfirmation from '../models/RoundConfirmation.js';
import GameSession from '../models/GameSession.js';
import User from '../models/User.js';
import { finishGameIfDone } from '../services/gameProgress.js';
import { sendDisputeNotification, sendCorrectionNotification } from '../services/emailService.js';

// POST /api/games/:gameId/rounds
// The host saves all rounds for a game at once. Passing isDraft=true means
// "Save draft" — other players cannot confirm yet. isDraft=false means
// "Enter results" — other players will see the rounds and can confirm.
// We delete any existing rounds and teams first so the host can freely edit and resubmit.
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
      return res.status(403).json({ message: 'You are not part of this game or not the host' });
    }

    // Block re-submission while non-hosts are still responding.
    // The host may only save when:
    //   - No rounds exist yet (first time entering results)
    //   - All rounds are still drafts (host is just saving a draft)
    //   - At least one round is Disputed (host needs to correct)
    // If rounds exist with isDraft: false and status: 'Pending', non-hosts
    // haven't all responded yet — host must wait.
    const existingRounds = await Round.find({ gameSession: gameId });
    const waitingForResponses = existingRounds.some(
      (r) => !r.isDraft && r.status === 'Pending'
    );
    if (waitingForResponses) {
      return res.status(403).json({ message: 'Waiting for all players to respond. You cannot re-submit yet.' });
    }

    // Remember each round's disputeCount so a corrected (re-submitted) round
    // keeps its count: a round disputed once stays "disputed once" after the
    // host edits it, so a later dispute is its SECOND and closes it for good.
    const prevDisputeCount = {};
    existingRounds.forEach((r) => {
      prevDisputeCount[r.roundNumber] = r.disputeCount ?? 0;
    });

    // Only delete rounds whose result is NOT final yet — those get recreated
    // with the host's corrected data. A round is final when it is Confirmed, or
    // when it was Disputed twice (the host's 24 h correction window has closed).
    // Final rounds are kept untouched so the host cannot re-open them.
    const isFinal = (r) =>
      r.status === 'Confirmed' || (r.status === 'Disputed' && r.disputeCount >= 2);
    const keptRounds = existingRounds.filter(isFinal);
    const deletableRounds = existingRounds.filter((r) => !isFinal(r));
    const deletableRoundIds = deletableRounds.map((r) => r._id);
    const deletableTeamIds = deletableRounds.flatMap((r) => r.teams);

    await RoundConfirmation.deleteMany({ round: { $in: deletableRoundIds } });
    await Team.deleteMany({ _id: { $in: deletableTeamIds } });
    await Round.deleteMany({ _id: { $in: deletableRoundIds } });

    // For each round in the request, only create it if that roundNumber is not
    // already final (final rounds were kept in the DB above).
    const keptNumbers = new Set(keptRounds.map((r) => r.roundNumber));

    // Spikeball score validation (only enforced on final submit, not drafts).
    // Rules: no negatives, no ties, someone must reach 21, and if > 21 the
    // difference must be exactly 2.
    if (!isDraft) {
      for (const round of rounds) {
        if (!round.teamA || round.teamA.length !== 2 || round.teamA.some((id) => !id)) {
          return res.status(400).json({ message: 'Each team must have 2 players.' });
        }
        if (!round.teamB || round.teamB.length !== 2 || round.teamB.some((id) => !id)) {
          return res.status(400).json({ message: 'Each team must have 2 players.' });
        }
        const a = Number(round.scoreTeamA);
        const b = Number(round.scoreTeamB);
        if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) {
          return res.status(400).json({ message: 'Scores must be non-negative integers.' });
        }
        if (a === b) {
          return res.status(400).json({ message: 'Scores cannot be tied.' });
        }
        const maxScore = Math.max(a, b);
        const minScore = Math.min(a, b);
        if (maxScore < 21) {
          return res.status(400).json({ message: 'At least one team must reach 21 points.' });
        }
        if (maxScore === 21 && minScore > 19) {
          return res.status(400).json({ message: 'At 21 the losing team can have at most 19 points (win by 2).' });
        }
        if (maxScore > 21 && (maxScore - minScore) !== 2) {
          return res.status(400).json({ message: 'Above 21 the difference must be exactly 2.' });
        }
      }
    }

    // For Casual games that the host finalises (isDraft: false), we skip the
    // 24 h review window entirely and confirm every round immediately. ELO is
    // never touched for Casual games (eloService skips them), so there is nothing
    // to dispute. The game is finished as soon as the rounds are saved.
    const game = await GameSession.findById(gameId);
    const isCasualSubmit = !isDraft && game.gameType === 'Casual';
    const now = new Date();

    const saved = await Promise.all(
      rounds
        .filter((round, index) => !keptNumbers.has(round.roundNumber ?? index + 1))
        .map(async (round, index) => {
        // Create the two teams for this round.
        const teamA = await Team.create({ side: 'A', players: round.teamA ?? [] });
        const teamB = await Team.create({ side: 'B', players: round.teamB ?? [] });

        const roundNum = round.roundNumber ?? index + 1;

        return Round.create({
          gameSession: gameId,
          roundNumber: roundNum,
          scoreTeamA: round.scoreTeamA,
          scoreTeamB: round.scoreTeamB,
          teams: [teamA._id, teamB._id],
          isDraft,
          // Casual games skip the review window: rounds are Confirmed right away.
          status: isCasualSubmit ? 'Confirmed' : 'Pending',
          confirmedAt: isCasualSubmit ? now : undefined,
          disputeCount: prevDisputeCount[roundNum] ?? 0,
        });
      })
    );

    // If every round is now Confirmed (Casual submit), close the game and record stats.
    if (isCasualSubmit) {
      await finishGameIfDone(gameId);
    }

    // If the host is correcting disputed rounds (not a first-time submit, not a
    // draft), notify all non-host players that a new 24 h review window started.
    const isCorrection = !isDraft && existingRounds.some((r) => r.status === 'Disputed');
    if (isCorrection) {
      const nonHostParticipations = await GameParticipation.find({ gameSession: gameId, isHost: false });
      const [host, nonHostUsers] = await Promise.all([
        User.findById(req.userId).select('firstName lastName'),
        User.find({ _id: { $in: nonHostParticipations.map((p) => p.user) } }).select('firstName email'),
      ]);
      sendCorrectionNotification(nonHostUsers, host, game).catch(() => {});
    }

    res.status(201).json(saved);
  } catch (error) {
    res.status(500).json({ message: 'Failed to save rounds', error: error.message });
  }
}

export async function confirmRound(req, res) {
  try {
    const { roundId } = req.params;
    const { isConfirmed } = req.body;

    // Non-hosts can only confirm once the host has finalized the round (isDraft: false).
    const round = await Round.findById(roundId);
    if (!round) return res.status(404).json({ message: 'Round not found' });
    if (round.isDraft) return res.status(403).json({ message: 'Host has not finalized this round yet' });

    // Once a round is no longer Pending (Confirmed or Disputed), its 24 h
    // window has closed — non-hosts cannot respond anymore.
    if (round.status !== 'Pending') {
      return res.status(403).json({ message: 'This round is already closed.' });
    }

    // Just RECORD the player's response. We do NOT resolve the round here:
    // disputes are only collected during the round's 24 h window. The round is
    // turned into Confirmed or Disputed once the window closes, inside
    // autoConfirmExpiredRounds (gameController). This gives every player the
    // full 24 h to react before the host may correct anything.
    // upsert: true means "insert if not found"; new: true returns the updated doc.
    const confirmation = await RoundConfirmation.findOneAndUpdate(
      { round: roundId, user: req.userId },
      { isConfirmed, respondedAt: new Date() },
      { upsert: true, new: true }
    );

    // If this is a dispute, notify the host so they know to correct the scores.
    if (!isConfirmed) {
      const game = await GameSession.findById(round.gameSession);
      const hostParticipation = await GameParticipation.findOne({ gameSession: round.gameSession, isHost: true });
      const [host, disputant] = await Promise.all([
        User.findById(hostParticipation.user).select('firstName email'),
        User.findById(req.userId).select('firstName lastName'),
      ]);
      sendDisputeNotification(host, disputant, game).catch(() => {});
    }

    res.status(201).json(confirmation);
  } catch (error) {
    res.status(500).json({ message: 'Failed to save round confirmation', error: error.message });
  }
}

export async function getRounds(req, res) {
    try {
        const { gameId } = req.params;

        const rawrounds = await Round.find({ gameSession: gameId })
            .sort({ roundNumber: 1 })
            .populate({path: 'teams', populate: { path: 'players', select: 'firstName lastName' }
            });

        // Load THIS user's own responses for these rounds, so the frontend can
        // show "you disputed" feedback. We build a map roundId -> isConfirmed.
        const roundIds = rawrounds.map((r) => r._id);
        const myConfirmations = await RoundConfirmation.find({
            round: { $in: roundIds },
            user: req.userId,
        });
        const myResponseByRound = {};
        myConfirmations.forEach((c) => {
            myResponseByRound[c.round.toString()] = c.isConfirmed;
        });

        const rounds = rawrounds.map((round) => {
        return {
            id: round._id,
            roundNumber: round.roundNumber,
            scoreTeamA: round.scoreTeamA,
            scoreTeamB: round.scoreTeamB,
            isDraft: round.isDraft,
            status: round.status,
            disputeCount: round.disputeCount,
            // The current user's own response: true = confirmed, false = disputed,
            // null = hasn't responded yet. (?? null turns "undefined" into null.)
            myResponse: myResponseByRound[round._id.toString()] ?? null,
            teamA: round.teams.find(team => team.side === 'A')?.players.map(player => ({
                id: player._id,
                firstName: player.firstName,
                lastName: player.lastName,
            })),
            teamB: round.teams.find(team => team.side === 'B')?.players.map(player => ({
                id: player._id,
                firstName: player.firstName,
                lastName: player.lastName,
            })),
        };
        });

        res.status(200).json(rounds);
    } catch (error) {
        res.status(500).json({ message: 'Failed to load rounds', error: error.message });
    }
}