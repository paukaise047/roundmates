import User from "../models/User.js";
import EloHistory from "../models/EloHistory.js";
import Friendship from "../models/Friendship.js";

// Turn a user's stored profile picture (binary data + content type) into a
// base64 data URI the client can drop straight into an <img src>, or null if
// they have no picture. Used by both handlers below.
function encodePicture(picture) {
  if (picture && picture.data) {
    const base64 = picture.data.toString("base64");
    return `data:${picture.contentType};base64,${base64}`;
  }
  return null;
}

// GET /api/leaderboard?scope=global|friends
// global (default): the top 20 players by elo.
// friends: the logged-in user plus their accepted friends, ranked among
// themselves. Either way each entry carries how the player's rank changed this
// month WITHIN the returned set.
export async function getLeaderboard(req, res) {
  try {
    const scope = req.query.scope === "friends" ? "friends" : "global";

    // Build the set of players to rank, depending on the scope.
    let leaders;
    if (scope === "friends") {
      // Every accepted friendship that involves me, in either direction.
      const friendships = await Friendship.find({
        status: "accepted",
        $or: [{ requester: req.userId }, { recipient: req.userId }],
      });

      // Collect both sides of each friendship into a Set (which drops
      // duplicates), seeded with my own id so I always appear in the list.
      const ids = new Set([String(req.userId)]);
      for (const f of friendships) {
        ids.add(String(f.requester));
        ids.add(String(f.recipient));
      }

      // No limit here: a friends list is small enough to show in full.
      leaders = await User.find({ _id: { $in: [...ids] } })
        .sort({ elo: -1 })
        .select("firstName lastName elo profilePicture");
    } else {
      // Top 20 players by elo, highest first.
      leaders = await User.find()
        .sort({ elo: -1 })
        .limit(20)
        .select("firstName lastName elo profilePicture");
    }

    // The 1st of the current month, computed once and reused for every user.
    // We only sum elo changes recorded on or after this date.
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Build each entry. Promise.all runs the per-user lookups in parallel; fine
    // for this many users in a demo (the friends list uses the same pattern).
    const entries = await Promise.all(
      leaders.map(async (user) => {
        // Net elo change so far this month: every change since the 1st, summed.
        const monthEntries = await EloHistory.find({
          user: user._id,
          createdAt: { $gte: startOfMonth },
        }).select("eloChange");
        const eloThisMonth = monthEntries.reduce(
          (sum, entry) => sum + entry.eloChange,
          0
        );

        return {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          elo: user.elo,
          profilePicture: encodePicture(user.profilePicture),
          // eloThisMonth is not sent to the client; it is only used below to
          // work out each player's rank a month ago (elo - eloThisMonth).
          eloThisMonth,
        };
      })
    );

    // Rank change over this month, computed WITHIN the returned set only (the
    // top 20, or me + my friends). It is a simple approximation: it can be off
    // if someone entered or left the set. `entries` is already in current-elo
    // order, so an entry's current rank is its index + 1. A user's elo a month
    // ago is their current elo minus what they gained/lost this month.
    const byMonthAgo = [...entries].sort(
      (a, b) => b.elo - b.eloThisMonth - (a.elo - a.eloThisMonth)
    );

    // previousRank[id] = position (1-based) in the month-ago ordering.
    const previousRank = new Map();
    byMonthAgo.forEach((entry, index) => {
      previousRank.set(String(entry.id), index + 1);
    });

    // rankChange > 0 means they moved UP (better) since a month ago.
    // We drop eloThisMonth here: it was only needed for the ranking above.
    const result = entries.map((entry, index) => {
      const currentRank = index + 1;
      const rankChange = previousRank.get(String(entry.id)) - currentRank;
      return {
        id: entry.id,
        firstName: entry.firstName,
        lastName: entry.lastName,
        elo: entry.elo,
        profilePicture: entry.profilePicture,
        rankChange,
      };
    });

    res.status(200).json(result);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to load leaderboard" });
  }
}

// GET /api/leaderboard/me
// The logged-in user's own row plus their global rank, so the leaderboard page
// can pin "Your position — #34" at the bottom when they are outside the top 20.
export async function getMyRank(req, res) {
  try {
    const me = await User.findById(req.userId).select(
      "firstName lastName elo profilePicture"
    );
    if (!me) {
      return res.status(404).json({ message: "User not found" });
    }

    // Global rank: how many players have a strictly higher elo, plus one. Ties
    // (equal elo) share the lower rank number, which is fine for the demo.
    const higher = await User.countDocuments({ elo: { $gt: me.elo } });

    res.status(200).json({
      id: me._id,
      firstName: me.firstName,
      lastName: me.lastName,
      elo: me.elo,
      profilePicture: encodePicture(me.profilePicture),
      rank: higher + 1,
      // No rankChange: a true global rank-change would need every user's
      // month-ago elo, so the pinned row simply shows no movement arrow.
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to load your rank" });
  }
}
