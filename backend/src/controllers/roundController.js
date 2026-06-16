import Round from '../models/Round.js';
import Team from '../models/Team.js';
import GameParticipation from '../models/GameParticipation.js';
import RoundConfirmation from '../models/RoundConfirmation.js';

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

    // Delete all existing rounds for this game so the host can resubmit freely.
    // Also delete the teams that belonged to those rounds.
    const existingRounds = await Round.find({ gameSession: gameId });
    const existingTeamIds = existingRounds.flatMap((round) => round.teams);
    await Team.deleteMany({ _id: { $in: existingTeamIds } });
    await Round.deleteMany({ gameSession: gameId });

    // For each round, create two Team documents (side A and side B),
    // then create the Round referencing both teams.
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
          status: 'Pending',
        });
      })
    );

    res.status(201).json(saved);
  } catch (error) {
    res.status(500).json({ message: 'Failed to save rounds', error: error.message });
  }
}

export async function confirmRound(req, res) {
  try {
    const { roundId } = req.params;
    const { status } = req.body;

    // findOneAndUpdate with upsert: true means:
    // - If a confirmation for this round + user already exists, update it.
    // - If not, create a new one.
    //upsert: true means "insert if not found". new: true means "return the updated document".
    const confirmation = await RoundConfirmation.findOneAndUpdate(
      { round: roundId, user: req.userId },
      { status, respondedAt: new Date() },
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
            .populate({path: 'teams', populate: { path: 'players', select: 'firstName lastName' }
            });

        const rounds = rawrounds.map((round) => {
        return {
            id: round._id,
            roundNumber: round.roundNumber,
            scoreTeamA: round.scoreTeamA,
            scoreTeamB: round.scoreTeamB,
            isDraft: round.isDraft,
            status: round.status,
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