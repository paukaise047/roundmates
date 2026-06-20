import Team from '../models/Team.js';
import Round from '../models/Round.js';

// These models are referenced by name inside .populate() below. Importing them
// here makes sure Mongoose has registered each one, otherwise populate throws
// "Schema hasn't been registered for model ...".
import '../models/GameSession.js';
import '../models/Spot.js';
import '../models/User.js';

// Helper functions for reading a player's game history. Several friend endpoints
// need the same Round/Team traversal, so it lives in one place.
//
// How the data is linked: a Round points to two Team documents, and each Team
// has a "players" array of User ids. So "rounds a user played in" means: find
// the teams that contain the user, then the rounds those teams belong to.

// Returns the user's Confirmed rounds, newest first, with the teams (and their
// players) and the game session (and its spot) populated. "limit" caps how many
// rounds we load.
export async function getRecentRounds(userId, limit) {
  // 1. Teams that include this user. .distinct('_id') returns just an array of
  //    team ids, not full Team documents.
  const teamIds = await Team.find({ players: userId }).distinct('_id');

  // 2. The confirmed rounds those teams played, newest first. $in means "the
  //    round's teams array contains one of these team ids".
  const rounds = await Round.find({ teams: { $in: teamIds }, status: 'Confirmed' })
    .populate({ path: 'teams', populate: { path: 'players', select: 'firstName lastName elo' } })
    .populate({ path: 'gameSession', populate: { path: 'spot' } })
    .sort({ confirmedAt: -1 })
    .limit(limit);

  return rounds;
}

// Returns the date of the user's most recent confirmed round, or null if they
// have never played one. We use this as the user's "last active" time, since we
// do not track logins separately.
export async function getLastActive(userId) {
  const rounds = await getRecentRounds(userId, 1);
  // Optional chaining (?.) returns undefined instead of crashing when the array
  // is empty; we turn that into null for a clean "never played" value.
  return rounds[0]?.confirmedAt ?? null;
}
