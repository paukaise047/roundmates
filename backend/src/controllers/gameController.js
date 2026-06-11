import GameParticipation from '../models/GameParticipation.js';

// These models are referenced by name inside .populate() below. Importing them
// here makes sure Mongoose has registered each one, otherwise populate throws
// "Schema hasn't been registered for model ...".
import '../models/GameSession.js';
import '../models/Spot.js';
import '../models/User.js';

// GET /api/games/mine
// Returns every game the current user takes part in, including the
// spot and the full list of players, so the frontend can render the page.
export async function getMyGames(req, res) {
  try {
    // 1. Find the current user's participations and pull in the linked
    //    GameSession, and inside each session pull in its Spot.
    const myParticipations = await GameParticipation.find({ user: req.userId })
      .populate({ path: 'gameSession', populate: { path: 'spot' } });

    // 2. Build one result object per game. For each game we also load all of
    //    its participants (with a few user fields) for the player row.
    const games = await Promise.all(
      myParticipations
        // Skip participations whose game was deleted (populate gives null then).
        .filter((mine) => mine.gameSession)
        .map(async (mine) => {
          const session = mine.gameSession;

          const allParticipants = await GameParticipation.find({ gameSession: session._id })
            .populate('user', 'firstName lastName elo profilePictureUrl email phoneNr');

          return {
            id: session._id,
            scheduledAt: session.scheduledAt,
            status: session.status,
            gameType: session.gameType,
            minElo: session.minElo,
            maxElo: session.maxElo,
            spot: session.spot,
            isHost: mine.isHost,
            bringsSet: mine.bringsSet,
            players: allParticipants
              .filter((p) => p.user) // skip players whose user was deleted
              .map((p) => ({
                id: p.user._id,
                firstName: p.user.firstName,
                lastName: p.user.lastName,
                elo: p.user.elo,
                profilePictureUrl: p.user.profilePictureUrl,
                isHost: p.isHost,
                bringsSet: p.bringsSet,
                email: p.user.email,
                ...(p.sharesPhoneNumber && { phoneNr: p.user.phoneNr})
              })),
          };
        })
    );

    res.status(200).json(games);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load games', error: error.message });
  }
}
