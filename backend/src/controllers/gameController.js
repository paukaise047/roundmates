import GameParticipation from '../models/GameParticipation.js';
import Round from '../models/Round.js';
import GameSession from '../models/GameSession.js';
import User from '../models/User.js';
import { autoConfirmExpiredRounds } from '../services/gameProgress.js';
import EloHistory from '../models/EloHistory.js';

// This model is referenced by name inside .populate() below. Importing it here
// makes sure Mongoose has registered it, otherwise populate throws
// "Schema hasn't been registered for model ...".
import '../models/Spot.js';

// GET /api/games/mine
// Returns every game the current user takes part in, including the
// spot and the full list of players, so the frontend can render the page.
export async function getMyGames(req, res) {
  try {
    // Lazily auto-confirm any rounds older than 24h before loading games.
    await autoConfirmExpiredRounds();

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
            .populate('user', 'firstName lastName elo email phoneNr');

          // Load all rounds once and derive the three status flags in JS.
          // .some() returns true as soon as one round matches the condition.
          const rounds = await Round.find({ gameSession: session._id });
          const hasDisputedRounds = rounds.some((r) => r.status === 'Disputed');
          const resultsPending = rounds.some((r) => !r.isDraft && r.status === 'Pending');
          const hasCorrectedRounds = rounds.some((r) => !r.isDraft && r.status === 'Pending' && r.disputeCount > 0);

          // For Elo games: sum the user's ELO changes across all rounds of this
          // game. For Casual games: null (no ELO is affected).
          let eloChange = null;
          if (session.gameType === 'Elo') {
            const rounds = await Round.find({ gameSession: session._id }).select('_id');
            const roundIds = rounds.map((r) => r._id);
            const history = await EloHistory.find({ user: req.userId, round: { $in: roundIds } });
            if (history.length > 0) {
              eloChange = history.reduce((sum, entry) => sum + entry.eloChange, 0);
            }
          }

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
            hasDisputedRounds,
            resultsPending,
            hasCorrectedRounds,
            eloChange,
            players: allParticipants
              .filter((p) => p.user) // skip players whose user was deleted
              .map((p) => ({
                id: p.user._id,
                firstName: p.user.firstName,
                lastName: p.user.lastName,
                elo: p.user.elo,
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

// GET /api/games
// Returns every game that is still "Open" (looking for players) that the current
// user is NOT already part of. Used by the Discover page so users can find games
// to join; games they host or already joined show on the "My Games" page instead.
export async function getOpenGames(req, res) {
  try {
    // 1. Find the ids of the sessions the user already takes part in, so we can
    //    leave them out. .distinct('gameSession') returns just an array of those
    //    ids (not full participation documents).
    const myGameIds = await GameParticipation.find({ user: req.userId }).distinct('gameSession');

    // 2. Look up the user's own ELO. We only show Elo games whose band the user
    //    fits into, so we need their rating to compare against.
    const me = await User.findById(req.userId).select('elo');
    const myElo = me.elo;

    // 3. Load all open games the user is not in. $nin means "_id not in this
    //    list". The $or keeps Casual games (open to anyone) plus Elo games whose
    //    minElo–maxElo band contains the user's ELO ($lte = "<=", $gte = ">=").
    //    Sort soonest-first, and pull in each game's spot (with lat/lng).
    const sessions = await GameSession.find({
      status: 'Open',
      _id: { $nin: myGameIds },
      $or: [
        { gameType: 'Casual' },
        { gameType: 'Elo', minElo: { $lte: myElo }, maxElo: { $gte: myElo } },
      ],
    })
      .populate('spot')
      .sort({ scheduledAt: 1 });

    // 4. For each game, also load its players (same approach as getMyGames).
    const games = await Promise.all(
      sessions.map(async (session) => {
        const allParticipants = await GameParticipation.find({ gameSession: session._id })
          .populate('user', 'firstName lastName elo');

        return {
          id: session._id,
          scheduledAt: session.scheduledAt,
          status: session.status,
          gameType: session.gameType,
          minElo: session.minElo,
          maxElo: session.maxElo,
          spot: session.spot,
          players: allParticipants
            .filter((p) => p.user) // skip players whose user was deleted
            .map((p) => ({
              id: p.user._id,
              firstName: p.user.firstName,
              lastName: p.user.lastName,
              elo: p.user.elo,
              isHost: p.isHost,
              bringsSet: p.bringsSet,
            })),
        };
      })
    );

    res.status(200).json(games);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load games', error: error.message });
  }
}

