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
  const rounds = await Round.find({ teams: { $in: teamIds }, phase: 'Confirmed' })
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

// Returns { winRate, gamesPlayed } for a user across all their confirmed rounds.
// winRate is a whole-number percentage (0-100) computed over rounds, or null if
// they have never played a confirmed round; gamesPlayed is the number of distinct
// games (GameSessions) they played in — a game has several rounds, so this is not
// the round count. Same win/loss logic used on the profile stats page, but for any
// user id (not just me).
export async function getOverallWinRate(userId) {
  // Same traversal as getRecentRounds, but with no limit (we need every round to
  // get a true overall rate) and we only need each player's id to find the user.
  const teamIds = await Team.find({ players: userId }).distinct('_id');
  const rounds = await Round.find({ teams: { $in: teamIds }, phase: 'Confirmed' })
    .populate({ path: 'teams', select: 'side players' });

  let wins = 0;
  let losses = 0;
  // Collect the distinct games these rounds belong to. round.gameSession is an
  // ObjectId (not populated here), so we key the Set by its string form. Several
  // rounds share one gameSession, so the Set's size is the real games-played count.
  const uniqueGameIds = new Set();
  for (const round of rounds) {
    uniqueGameIds.add(String(round.gameSession));

    // Find the two sides. side 'A' and 'B' tell us which score belongs to whom.
    const teamA = round.teams.find((t) => t.side === 'A');
    const teamB = round.teams.find((t) => t.side === 'B');
    if (!teamA || !teamB) continue;

    // Which side was the user on? .some() checks if any player id matches. We
    // compare as strings because MongoDB ids are objects, not plain values.
    const onA = teamA.players.some((p) => String(p) === String(userId));
    const won = onA
      ? round.scoreTeamA > round.scoreTeamB
      : round.scoreTeamB > round.scoreTeamA;

    if (won) wins += 1;
    else losses += 1;
  }

  const total = wins + losses;
  // null winRate (not 0) means "never played", so the UI can show a dash instead of 0%.
  // gamesPlayed is the count of distinct games, so it can be lower than the round total.
  return {
    winRate: total > 0 ? Math.round((wins / total) * 100) : null,
    gamesPlayed: uniqueGameIds.size,
  };
}
