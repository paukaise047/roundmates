import Round from '../models/Round.js';
import Team from '../models/Team.js';
import GameParticipation from '../models/GameParticipation.js';
import RoundConfirmation from '../models/RoundConfirmation.js';
import GameSession from '../models/GameSession.js';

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

    // Save the disputeCount AND status per roundNumber so we can carry them over.
    // Confirmed rounds keep their status — only Disputed rounds get reset to Pending.
    const prevRoundData = {};
    existingRounds.forEach((r) => {
      prevRoundData[r.roundNumber] = {
        disputeCount: r.disputeCount ?? 0,
        status: r.status,
        confirmedAt: r.confirmedAt,
      };
    });

    // Only delete rounds that are NOT Confirmed — those keep their state.
    // Disputed/Pending rounds get recreated with updated data from the host.
    const confirmedRounds = existingRounds.filter((r) => r.status === 'Confirmed');
    const deletableRounds = existingRounds.filter((r) => r.status !== 'Confirmed');
    const deletableRoundIds = deletableRounds.map((r) => r._id);
    const deletableTeamIds = deletableRounds.flatMap((r) => r.teams);

    await RoundConfirmation.deleteMany({ round: { $in: deletableRoundIds } });
    await Team.deleteMany({ _id: { $in: deletableTeamIds } });
    await Round.deleteMany({ _id: { $in: deletableRoundIds } });

    // For each round in the request, only create it if that roundNumber is not
    // already confirmed (confirmed rounds were kept in the DB above).
    const confirmedNumbers = new Set(confirmedRounds.map((r) => r.roundNumber));

    const saved = await Promise.all(
      rounds
        .filter((round, index) => !confirmedNumbers.has(round.roundNumber ?? index + 1))
        .map(async (round, index) => {
        // Create the two teams for this round.
        const teamA = await Team.create({ side: 'A', players: round.teamA ?? [] });
        const teamB = await Team.create({ side: 'B', players: round.teamB ?? [] });

        const roundNum = round.roundNumber ?? index + 1;
        const prev = prevRoundData[roundNum];

        return Round.create({
          gameSession: gameId,
          roundNumber: roundNum,
          scoreTeamA: round.scoreTeamA,
          scoreTeamB: round.scoreTeamB,
          teams: [teamA._id, teamB._id],
          isDraft,
          status: 'Pending',
          disputeCount: prev?.disputeCount ?? 0,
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
    const { isConfirmed } = req.body;

    if (typeof isConfirmed !== 'boolean') {
      return res.status(400).json({ message: 'isConfirmed must be true or false' });
    }

    // Non-hosts can only confirm once the host has finalized the round (isDraft: false).
    const round = await Round.findById(roundId);
    if (!round) return res.status(404).json({ message: 'Round not found' });
    if (round.isDraft) return res.status(403).json({ message: 'Host has not finalized this round yet' });

    // Once a round is no longer Pending (Confirmed or Disputed), the vote is
    // closed — non-hosts cannot change their answer anymore.
    if (round.status !== 'Pending') {
      return res.status(403).json({ message: 'This round is already closed.' });
    }

    // findOneAndUpdate with upsert: true means:
    // - If a confirmation for this round + user already exists, update it.
    // - If not, create a new one.
    // upsert: true means "insert if not found". new: true means "return the updated document".
    const confirmation = await RoundConfirmation.findOneAndUpdate(
      { round: roundId, user: req.userId },
      { isConfirmed, respondedAt: new Date() },
      { upsert: true, new: true }
    );

    // After saving, check if all non-hosts have now confirmed this round.
    // Load all non-host participants of this game.
    const nonHosts = await GameParticipation.find({
      gameSession: round.gameSession,
      isHost: false,
    });

    // Load all confirmations for this round.
    const confirmations = await RoundConfirmation.find({ round: roundId });

    // Every non-host has responded when the number of confirmations matches.
    const allResponded = confirmations.length === nonHosts.length;

    if (allResponded) {
      const isDisputed = confirmations.some((c) => !c.isConfirmed);

      if (isDisputed) {
        const newDisputeCount = round.disputeCount + 1;

        await Round.findByIdAndUpdate(roundId, {
          status: 'Disputed',
          disputeCount: newDisputeCount,
        });

        // If this round has been disputed twice it is permanently closed.
        // Check if all rounds are now in a terminal state (Confirmed, or
        // Disputed with disputeCount >= 2) and if so finish the game.
        if (newDisputeCount >= 2) {
          const allRounds = await Round.find({ gameSession: round.gameSession });
          const allTerminal = allRounds.every((r) => {
            // The round we just updated is not yet reflected in allRounds,
            // so handle it separately using the new values.
            if (r._id.equals(round._id)) return true;
            return r.status === 'Confirmed' || (r.status === 'Disputed' && r.disputeCount >= 2);
          });
          if (allTerminal) {
            await GameSession.findByIdAndUpdate(round.gameSession, { status: 'Finished' });
          }
        }
        // If newDisputeCount === 1: game stays open, host can correct the round.

      } else {
        // All 3 non-hosts confirmed — round is done.
        await Round.findByIdAndUpdate(roundId, {
          status: 'Confirmed',
          confirmedAt: new Date(),
        });

        // Check if every round is now terminal.
        const allRounds = await Round.find({ gameSession: round.gameSession });
        const allTerminal = allRounds.every((r) => {
          if (r._id.equals(round._id)) return true;
          return r.status === 'Confirmed' || (r.status === 'Disputed' && r.disputeCount >= 2);
        });
        if (allTerminal) {
          await GameSession.findByIdAndUpdate(round.gameSession, { status: 'Finished' });
        }
      }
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