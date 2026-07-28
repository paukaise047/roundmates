import User from "../models/User.js";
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

    const result = leaders.map((user) => ({
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      elo: user.elo,
    }));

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
