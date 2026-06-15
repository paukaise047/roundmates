import Round from '../models/Round.js';
import Team from '../models/Team.js';
import GameParticipation from '../models/GameParticipation.js';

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