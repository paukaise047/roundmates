import User from "../models/User.js";
import EloHistory from "../models/EloHistory.js";
import Friendship from "../models/Friendship.js";

// GET /api/leaderboard?scope=global|friends
// global (default): the top 20 players by elo.
// friends: the logged-in user plus their accepted friends, ranked among
// themselves.
export async function getLeaderboard(req, res) {
  try {
    const scope = req.query.scope === "friends" ? "friends" : "global";

    let leaders;
    if (scope === "friends") {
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
        .select("firstName lastName elo");
    } else {
      // Top 20 players by elo, highest first.
      leaders = await User.find()
        .sort({ elo: -1 })
        .limit(20)
        .select("firstName lastName elo");
    }

    // Anything recorded within the last 3 days (72 hours), computed once and
    // reused for every user. We only sum elo changes recorded on or after this.
    const windowStart = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

    // Net elo change over the last 3 days per player, in ONE aggregation instead
    // of one find() per leader. We match this board's players whose entries fall
    // within the window, then $sum their eloChange grouped by user. Players with
    // no games in the last 3 days simply don't appear in the result.
    const changeRows = await EloHistory.aggregate([
      {
        $match: {
          user: { $in: leaders.map((u) => u._id) },
          createdAt: { $gte: windowStart },
        },
      },
      { $group: { _id: "$user", recentChange: { $sum: "$eloChange" } } },
    ]);
    const recentChangeByUser = new Map(
      changeRows.map((r) => [String(r._id), r.recentChange]),
    );

    const entries = leaders.map((user) => ({
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      elo: user.elo,
      // Net elo delta over the last 3 days (0 if they've played nothing recent).
      // ?? returns the left value unless it is null or undefined.
      recentChange: recentChangeByUser.get(String(user._id)) ?? 0,
    }));

    // Rebuild the board as it stood 3 days ago by subtracting each player's
    // recent elo change, then rank that ordering.
    // previousRank[id] = position (1-based) on that "3 days ago" board.
    const beforeWindow = [...entries].sort(
      (a, b) => b.elo - b.recentChange - (a.elo - a.recentChange),
    );
    const previousRank = new Map();
    beforeWindow.forEach((entry, index) => {
      previousRank.set(String(entry.id), index + 1);
    });

    // rankChange > 0 means they moved UP (better) over the last 3 days.
    const result = entries.map((entry, index) => {
      const currentRank = index + 1;
      const rankChange = previousRank.get(String(entry.id)) - currentRank;
      return {
        id: entry.id,
        firstName: entry.firstName,
        lastName: entry.lastName,
        elo: entry.elo,
        rankChange,
      };
    });

    res.status(200).json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load leaderboard" });
  }
}

// GET /api/leaderboard/me
// The logged-in user's own row plus their global rank, so the leaderboard page
// can pin "Your position — #34" at the bottom when they are outside the top 20.
export async function getMyRank(req, res) {
  try {
    const me = await User.findById(req.userId).select("firstName lastName elo");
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
      rank: higher + 1,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load your rank" });
  }
}
