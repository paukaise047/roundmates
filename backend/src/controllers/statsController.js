import GameParticipation from '../models/GameParticipation.js';

// These models are referenced through .populate() below. Importing them makes
// sure Mongoose has registered them, otherwise populate throws.
import '../models/GameSession.js';

// GET /api/users/me/stats
// Computes the logged-in user's profile stats. The id comes from req.userId,
// which requireAuth read from the token.
export async function getMyStats(req, res) {
  try {
    // Load every game this user joined and pull in the linked session, so we
    // can read each session's status.
    const participations = await GameParticipation.find({ user: req.userId })
      .populate('gameSession');

    // "Games played" = participations whose session has already been finished.
    // The "p.gameSession &&" guard skips sessions that were deleted (null).
    const gamesPlayed = participations.filter(
      (p) => p.gameSession && p.gameSession.status === 'Finished'
    ).length;

    res.status(200).json({ gamesPlayed });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load stats', error: error.message });
  }
}
