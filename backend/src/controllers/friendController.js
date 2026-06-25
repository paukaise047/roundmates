import Friendship from '../models/Friendship.js';
import User from '../models/User.js';
import EloHistory from '../models/EloHistory.js';
import { getRecentRounds, getLastActive, getOverallWinRate } from '../services/playerHistory.js';
import { sendFriendRequestNotification } from '../services/emailService.js';

// ---------------------------------------------------------------------------
// Small helpers used by several endpoints below.
// ---------------------------------------------------------------------------

// MongoDB ids are objects, so comparing them with === does not work. We turn
// both into strings first. This is used everywhere we compare two user ids.
function sameId(a, b) {
  return String(a) === String(b);
}

// Build the filter for "an accepted friendship between me and otherId", in
// either direction (it does not matter who sent the request).
function friendshipBetween(myId, otherId) {
  return {
    status: 'accepted',
    $or: [
      { requester: myId, recipient: otherId },
      { requester: otherId, recipient: myId },
    ],
  };
}

// Turn one populated round into a result summary from the given player's point
// of view: did they win, who did they play, where, and when.
function summarizeRound(round, playerId) {
  // The team the player was on this round.
  const myTeam = round.teams.find((t) => t.players.some((p) => sameId(p._id, playerId)));
  if (!myTeam) return null; // safety: player not actually in this round
  const otherTeam = round.teams.find((t) => t !== myTeam);

  // Pick the right score for the player's side, then the opponents' score.
  const myScore = myTeam.side === 'A' ? round.scoreTeamA : round.scoreTeamB;
  const otherScore = myTeam.side === 'A' ? round.scoreTeamB : round.scoreTeamA;

  return {
    result: myScore > otherScore ? 'W' : 'L',
    score: `${myScore}:${otherScore}`,
    when: round.confirmedAt,
    place: round.gameSession?.spot?.name ?? null,
    opponents: otherTeam
      ? otherTeam.players.map((p) => ({
          id: p._id,
          firstName: p.firstName,
          lastName: p.lastName,
          elo: p.elo,
        }))
      : [],
  };
}

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

// GET /api/friends?sort=active|elo
// Returns the logged-in user's accepted friends, with each friend's current
// ELO, their latest ELO change (for the trend arrow), and when they last
// played (their "activity"). sort=active (default) lists most-recently-active
// first; sort=elo lists friends whose ELO is closest to mine first ("Same ELO").
export async function getFriends(req, res) {
  try {
    const myId = req.userId;
    const me = await User.findById(myId).select('elo');

    const friendships = await Friendship.find({
      status: 'accepted',
      $or: [{ requester: myId }, { recipient: myId }],
    })
      .populate('requester', 'firstName lastName elo')
      .populate('recipient', 'firstName lastName elo');

    // For each friendship, the "other user" is whichever side is not me. Then
    // load their last-active date and latest ELO change. Promise.all runs these
    // per-friend lookups in parallel; fine for the small number of friends in a
    // demo (a single aggregation could replace it if the user base grew).
    const friends = await Promise.all(
      friendships.map(async (f) => {
        const other = sameId(f.requester._id, myId) ? f.recipient : f.requester;
        const lastActive = await getLastActive(other._id);
        const latest = await EloHistory.findOne({ user: other._id })
          .sort({ createdAt: -1 })
          .select('eloChange');

        return {
          id: other._id,
          firstName: other.firstName,
          lastName: other.lastName,
          elo: other.elo,
          eloDelta: latest ? latest.eloChange : 0,
          lastActive,
        };
      })
    );

    if (req.query.sort === 'elo') {
      // Closest ELO to mine first.
      friends.sort((a, b) => Math.abs(a.elo - me.elo) - Math.abs(b.elo - me.elo));
    } else {
      // Most recently active first. Friends who never played (null) sort last
      // because we treat their time as 0.
      friends.sort((a, b) => {
        const ta = a.lastActive ? new Date(a.lastActive).getTime() : 0;
        const tb = b.lastActive ? new Date(b.lastActive).getTime() : 0;
        return tb - ta;
      });
    }

    res.status(200).json(friends);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load friends', error: error.message });
  }
}

// GET /api/friends/requests
// Returns pending requests split into "incoming" (someone asked to add me, so I
// can Accept/Decline) and "sent" (I asked to add them, shown as "Sent").
export async function getRequests(req, res) {
  try {
    const myId = req.userId;

    const pending = await Friendship.find({
      status: 'pending',
      $or: [{ requester: myId }, { recipient: myId }],
    })
      .populate('requester', 'firstName lastName elo')
      .populate('recipient', 'firstName lastName elo');

    const incoming = pending
      .filter((f) => sameId(f.recipient._id, myId))
      .map((f) => ({
        requestId: f._id,
        user: {
          id: f.requester._id,
          firstName: f.requester.firstName,
          lastName: f.requester.lastName,
          elo: f.requester.elo,
        },
      }));

    const sent = pending
      .filter((f) => sameId(f.requester._id, myId))
      .map((f) => ({
        requestId: f._id,
        user: {
          id: f.recipient._id,
          firstName: f.recipient.firstName,
          lastName: f.recipient.lastName,
          elo: f.recipient.elo,
        },
      }));

    res.status(200).json({ incoming, sent });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load requests', error: error.message });
  }
}

// POST /api/friends/requests   body: { userId }
// Send a friend request to another user.
export async function sendRequest(req, res) {
  try {
    const myId = req.userId;
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ message: 'userId is required' });
    }
    if (sameId(userId, myId)) {
      return res.status(400).json({ message: 'You cannot add yourself' });
    }

    const target = await User.findById(userId);
    if (!target) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Block a second request/friendship in either direction.
    const existing = await Friendship.findOne({
      $or: [
        { requester: myId, recipient: userId },
        { requester: userId, recipient: myId },
      ],
    });
    if (existing) {
      return res.status(400).json({ message: 'A request or friendship already exists' });
    }

    const created = await Friendship.create({ requester: myId, recipient: userId, status: 'pending' });

    // Email the recipient that they got a request. We need the requester's name
    // for the email, which is not loaded yet (we only have myId), so look it up.
    const requester = await User.findById(myId).select('firstName lastName');

    // Wrapped in its own try/catch so a mail problem (e.g. Gmail down) never
    // fails the friend request itself — the request was already saved above.
    try {
      await sendFriendRequestNotification(target, requester);
    } catch (mailError) {
      console.error('Friend request email failed:', mailError.message);
    }

    res.status(201).json({ requestId: created._id, status: created.status });
  } catch (error) {
    res.status(500).json({ message: 'Failed to send request', error: error.message });
  }
}

// POST /api/friends/requests/:id/accept
// Accept a pending request. Only the recipient may accept.
export async function acceptRequest(req, res) {
  try {
    const myId = req.userId;
    const request = await Friendship.findById(req.params.id);

    if (!request || request.status !== 'pending' || !sameId(request.recipient, myId)) {
      return res.status(404).json({ message: 'Request not found' });
    }

    request.status = 'accepted';
    await request.save();
    res.status(200).json({ requestId: request._id, status: request.status });
  } catch (error) {
    res.status(500).json({ message: 'Failed to accept request', error: error.message });
  }
}

// DELETE /api/friends/requests/:id
// Remove a pending request: the recipient declines it, or the requester cancels
// it. Either way the document is deleted.
export async function declineRequest(req, res) {
  try {
    const myId = req.userId;
    const request = await Friendship.findById(req.params.id);

    if (
      !request ||
      request.status !== 'pending' ||
      (!sameId(request.recipient, myId) && !sameId(request.requester, myId))
    ) {
      return res.status(404).json({ message: 'Request not found' });
    }

    await request.deleteOne();
    res.status(200).json({ message: 'Request removed' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to remove request', error: error.message });
  }
}

// DELETE /api/friends/:userId
// Remove an existing friend (deletes the accepted friendship in either direction).
export async function removeFriend(req, res) {
  try {
    const myId = req.userId;
    const removed = await Friendship.findOneAndDelete(friendshipBetween(myId, req.params.userId));

    if (!removed) {
      return res.status(404).json({ message: 'Friendship not found' });
    }
    res.status(200).json({ message: 'Friend removed' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to remove friend', error: error.message });
  }
}

// GET /api/friends/:userId/games
// Returns a friend's recent games (last 5), how many games we have both played
// in, and the friend's overall win rate. Only works if we are friends.
export async function getFriendGames(req, res) {
  try {
    const myId = req.userId;
    const friendId = req.params.userId;

    const friendship = await Friendship.findOne(friendshipBetween(myId, friendId));
    if (!friendship) {
      return res.status(404).json({ message: 'Not friends with this user' });
    }

    // The friend's last 5 games, from the friend's point of view.
    const recent = await getRecentRounds(friendId, 5);
    const games = recent.map((r) => summarizeRound(r, friendId)).filter(Boolean);
    const results = games.map((g) => g.result);

    // "Games together": any round we both appeared in, whether as teammates or
    // opponents. We pull more rounds (up to 50) so the count is not capped at the
    // 5 shown above. This is just a count, not a win/loss record.
    const friendRounds = await getRecentRounds(friendId, 50);
    const together = friendRounds.filter((r) =>
      r.teams.some((t) => t.players.some((p) => sameId(p._id, myId)))
    );
    const gamesTogether = together.length;

    // The friend's overall win rate across all their games (not just ours).
    const winRate = await getOverallWinRate(friendId);

    res.status(200).json({
      results,
      lastGameWhen: games[0]?.when ?? null,
      lastGamePlace: games[0]?.place ?? null,
      games,
      gamesTogether,
      winRate,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load friend games', error: error.message });
  }
}

// GET /api/friends/recent-opponents
// Returns players the logged-in user recently played against and is not already
// connected to (no friendship and no pending request). Used by the "Add" list.
export async function getRecentOpponents(req, res) {
  try {
    const myId = req.userId;
    const rounds = await getRecentRounds(myId, 10);

    // Collect opposing-team players. A Map keyed by user id keeps each opponent
    // once; because rounds are newest-first, the first time we see someone is
    // their most recent game against me, so we keep that "when".
    const seen = new Map();
    for (const round of rounds) {
      const myTeam = round.teams.find((t) => t.players.some((p) => sameId(p._id, myId)));
      const otherTeam = round.teams.find((t) => t !== myTeam);
      if (!myTeam || !otherTeam) continue;

      for (const player of otherTeam.players) {
        if (sameId(player._id, myId)) continue;
        if (!seen.has(String(player._id))) {
          seen.set(String(player._id), { user: player, when: round.confirmedAt });
        }
      }
    }

    // Exclude anyone I already have a friendship or pending request with.
    const related = await Friendship.find({ $or: [{ requester: myId }, { recipient: myId }] });
    const excluded = new Set();
    for (const f of related) {
      excluded.add(String(f.requester));
      excluded.add(String(f.recipient));
    }

    const opponents = [...seen.values()]
      .filter((o) => !excluded.has(String(o.user._id)))
      // Most recent game first. new Date(...) turns the stored date into a
      // timestamp; subtracting gives a positive number when b is newer, which
      // sorts b before a (descending by recency).
      .sort((a, b) => new Date(b.when) - new Date(a.when))
      .map((o) => ({
        id: o.user._id,
        firstName: o.user.firstName,
        lastName: o.user.lastName,
        elo: o.user.elo,
        when: o.when,
      }));

    res.status(200).json(opponents);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load recent opponents', error: error.message });
  }
}
