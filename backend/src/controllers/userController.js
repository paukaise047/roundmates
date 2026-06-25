import User from "../models/User.js";
import Friendship from "../models/Friendship.js";
import Subscription from "../models/Payment/Subscription.js";

// GET /api/users/me
// Returns the logged-in user's profile fields (no password). The id is not in
// the URL; it comes from req.userId, which requireAuth read from the token.
export async function getMe(req, res) {
  try {
    const userdata = await User.findById(req.userId);

    if (!userdata) {
      return res.status(404).json({ message: "User not found" });
    }

    // Check for an active Premium subscription so the frontend knows whether
    // to show or blur the pro stats. findOne returns null if nothing matches.
    const activePremium = await Subscription.findOne({
      user: userdata._id,
      tier: 'Premium',
      status: 'active',
    });

    res.status(200).json({
      id: userdata._id,
      firstName: userdata.firstName,
      lastName: userdata.lastName,
      email: userdata.email,
      elo: userdata.elo,
      peakElo: userdata.peakElo,
      city: userdata.city,
      createdAt: userdata.createdAt,
      isPro: activePremium !== null,
    });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to load user", error: error.message });
  }
}

// GET /api/users/:id/picture
// Streams the user's profile picture as raw image bytes. The browser requests
// this URL via <img src="...">, so we respond with the actual image, not JSON.
export async function getProfilePicture(req, res) {
  try {
    const user = await User.findById(req.params.id);

    if (!user || !user.profilePicture || !user.profilePicture.data) {
      return res.status(404).json({ message: "No profile picture" });
    }

    // Tells the browser what kind of file is coming (e.g. image/jpeg).
    // Without this the browser does not know how to display the bytes.
    res.set("Content-Type", user.profilePicture.contentType);
    // Send the raw image bytes — not JSON, actual image data.
    res.send(user.profilePicture.data);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to load picture", error: error.message });
  }
}

// GET /api/users/search?q=&minElo=&maxElo=&sort=
// Finds players by name and/or ELO range, for the "Search by name or ELO" and
// "Find players" features. Each result is annotated with the logged-in user's
// relationship to it, so the UI knows whether to show "Add", "Sent", or
// "Friends". The current user is always excluded from the results.
export async function searchUsers(req, res) {
  try {
    const myId = req.userId;
    const { q, minElo, maxElo, sort } = req.query;

    // Build the database filter step by step. Always exclude myself ($ne).
    const filter = { _id: { $ne: myId } };

    if (q) {
      // Escape regex special characters so a user typing "." or "*" can't break
      // the pattern. $& in the replacement means "the matched character".
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(safe, "i"); // "i" = case-insensitive
      filter.$or = [{ firstName: pattern }, { lastName: pattern }];
    }

    if (minElo || maxElo) {
      filter.elo = {};
      if (minElo) filter.elo.$gte = Number(minElo); // $gte = greater than or equal
      if (maxElo) filter.elo.$lte = Number(maxElo); // $lte = less than or equal
    }

    const users = await User.find(filter)
      .select("firstName lastName elo")
      .sort(sort === "elo" ? { elo: -1 } : { firstName: 1 })
      .limit(20);

    // Load the friendships between me and the found users in one query, then map
    // each user id to its relationship label.
    const ids = users.map((u) => u._id);
    const relations = await Friendship.find({
      $or: [
        { requester: myId, recipient: { $in: ids } },
        { recipient: myId, requester: { $in: ids } },
      ],
    });

    const relationById = new Map();
    for (const f of relations) {
      const iAmRequester = String(f.requester) === String(myId);
      const otherId = iAmRequester ? String(f.recipient) : String(f.requester);
      let label;
      if (f.status === "accepted") label = "friends";
      else if (iAmRequester) label = "pending_sent";
      else label = "pending_received";
      relationById.set(otherId, label);
    }

    const results = users.map((u) => ({
      id: u._id,
      firstName: u.firstName,
      lastName: u.lastName,
      elo: u.elo,
      relationship: relationById.get(String(u._id)) || "none",
    }));

    res.status(200).json(results);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to search users", error: error.message });
  }
}
