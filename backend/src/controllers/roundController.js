import Round from '../models/Round.js';
import Team from '../models/Team.js';
import GameParticipation from '../models/GameParticipation.js';
import RoundConfirmation from '../models/RoundConfirmation.js';
import GameSession from '../models/GameSession.js';
import { finishGameIfDone } from '../services/gameProgress.js';

// POST /api/games/:gameId/rounds
// The host saves all rounds for a game at once. Passing isDraft=true means
// "Save draft" — other players cannot confirm yet. isDraft=false means
// "Enter results" — other players will see the rounds and can confirm.
// While still a draft, the host may freely edit and resubmit (we delete the old
// draft rounds and recreate them). Once results are submitted, they are final:
// there is no correction flow.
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

    // Results can only be submitted once. As soon as any round is finalized
    // (isDraft: false), the host cannot save again — there is no correction flow.
    const existingRounds = await Round.find({ gameSession: gameId });
    const alreadySubmitted = existingRounds.some((r) => !r.isDraft);
    if (alreadySubmitted) {
      return res.status(403).json({ message: 'Results have already been submitted and cannot be changed.' });
    }

    // Everything left is a draft. Delete the old drafts (rounds + their teams +
    // any confirmations) so we can recreate them from the host's latest input.
    const existingRoundIds = existingRounds.map((r) => r._id);
    const existingTeamIds = existingRounds.flatMap((r) => r.teams);
    await RoundConfirmation.deleteMany({ round: { $in: existingRoundIds } });
    await Team.deleteMany({ _id: { $in: existingTeamIds } });
    await Round.deleteMany({ _id: { $in: existingRoundIds } });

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
    // An Elo submit opens the review window: the game moves to "InReview" so the
    // whole app can tell its phase from the game alone.
    const isEloSubmit = !isDraft && game.gameType === 'Elo';
    const now = new Date();

    const saved = await Promise.all(
      rounds.map(async (round, index) => {
        // Create the two teams for this round.
        const teamA = await Team.create({ side: 'A', players: round.teamA ?? [] });
        const teamB = await Team.create({ side: 'B', players: round.teamB ?? [] });

        return Round.create({
          gameSession: gameId,
          roundNumber: round.roundNumber ?? index + 1,
          scoreTeamA: round.scoreTeamA,
          scoreTeamB: round.scoreTeamB,
          teams: [teamA._id, teamB._id],
          isDraft,
          // Casual games skip the review window: rounds are Confirmed right away.
          status: isCasualSubmit ? 'Confirmed' : 'Pending',
          confirmedAt: isCasualSubmit ? now : undefined,
        });
      })
    );

    // If every round is now Confirmed (Casual submit), close the game and record stats.
    if (isCasualSubmit) {
      await finishGameIfDone(gameId);
    } else if (isEloSubmit) {
      // Open the review window at the game level.
      await GameSession.findByIdAndUpdate(gameId, { status: 'InReview' });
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
    // autoConfirmExpiredRounds (gameProgress). That is also where the host gets
    // ONE dispute notification, so we send nothing here.
    // upsert: true means "insert if not found"; new: true returns the updated doc.
    const confirmation = await RoundConfirmation.findOneAndUpdate(
      { round: roundId, user: req.userId },
      { isConfirmed, respondedAt: new Date() },
      { upsert: true, new: true }
    );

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