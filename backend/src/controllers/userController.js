import User from "../models/User.js";
import Friendship from "../models/Friendship.js";
import { serialize } from "cookie";
import GameParticipation from "../models/GameParticipation.js";
import leaveGameById from "../services/leaveGame.js";
import { stripe } from "../config.js";

// GET /api/users/me
// Returns the logged-in user's profile fields (no password). The id is not in
// the URL; it comes from req.userId, which requireAuth read from the token.
export async function getMe(req, res) {
  try {
    // Exclude the embedded profile-picture blob: this endpoint never returns it
    // (the image is served separately by GET /api/users/:id/profile-picture), so
    // pulling up to ~2.8 MB from Atlas on every app load is pure waste.
    const userdata = await User.findById(req.userId).select("-profilePicture");

    if (!userdata) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({
      id: userdata._id,
      firstName: userdata.firstName,
      lastName: userdata.lastName,
      email: userdata.email,
      phoneNr: userdata.phoneNr,
      elo: userdata.elo,
      peakElo: userdata.peakElo,
      city: userdata.city,
      createdAt: userdata.createdAt,
      isPremium: userdata.isPremium,
      cancelAtPeriodEnd: userdata.cancelAtPeriodEnd,
      currentPeriodEnd: userdata.currentPeriodEnd,
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to load user" });
  }
}

export async function deleteMe(req, res) {
  try {
    const user = await User.findById(req.userId).select("-profilePicture");
    if (!user) {
      return res.status(404).json({ message: "User was not found" });
    }

    try {
      if (user.stripeSubscriptionId) {
        await stripe.subscriptions.cancel(user.stripeSubscriptionId);
      }
    } catch {
      // Subscription already cancelled/gone on Stripe's side — safe to ignore.
    }

    const participations = await GameParticipation.find({
      user: req.userId,
    });

    for (const p of participations) {
      try {
        await leaveGameById(p.gameSession, req.userId);
      } catch {
        //skip games that can't be left
      }
    }

    await Friendship.deleteMany({
      $or: [{ requester: req.userId }, { recipient: req.userId }],
    });

    await User.findByIdAndDelete(req.userId, { projection: { profilePicture: 0 } });

    const expiredCookie = serialize("sessionToken", "", {
      httpOnly: true,
      // Currently only http and not all browsers acknowledge localhost as secure. There false for now
      secure: false,
      sameSite: "strict",
      maxAge: 0,
      path: "/",
    });

    res.setHeader("Set-Cookie", expiredCookie);
    res.status(200).json({ message: "Account was successfully deleted" });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to delete account" });
  }
}

// GET /api/users/:id/picture
// Streams the user's profile picture as raw image bytes. The browser requests
// this URL via <img src="...">, so we respond with the actual image, not JSON.
export async function getProfilePicture(req, res) {
  try {
    // Only the picture field is needed here, not the whole user document.
    const user = await User.findById(req.params.id).select("profilePicture");

    if (!user || !user.profilePicture || !user.profilePicture.data) {
      // 204 No Content: kein Bild vorhanden. Der Browser feuert trotzdem onError
      // im <img>-Tag, aber loggt keinen roten 404-Fehler in der Konsole.
      return res.status(204).end();
    }

    // Let the browser cache the avatar so a page like the leaderboard (which
    // shows ~20 of them) doesn't re-request every image on each visit. Views of
    // the current user's own avatar bust this with a ?t=<version> query param
    // when they upload a new one (see AppNav), so a stale image self-corrects.
    res.set("Cache-Control", "private, max-age=3600");
    // Tells the browser what kind of file is coming (e.g. image/webp).
    // Without this the browser does not know how to display the bytes.
    res.set("Content-Type", user.profilePicture.contentType);
    // Send the raw image bytes — not JSON, actual image data.
    res.send(user.profilePicture.data);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to load picture" });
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

    // Only treat q as a search term when it is actually a string. If a client
    // sends ?q[$gt]= the parser makes q an object, and q.trim() would crash.
    if (typeof q === "string" && q.trim()) {
      // Split the query into words so a full name like "Joshua Eins" matches the
      // first name "Joshua" and the last name "Eins". \s+ splits on any run of
      // whitespace. Each word must appear in the first name, last name, or email,
      // so we combine the per-word conditions with $and. An email like
      // "emma@mail.de" has no spaces, so it stays a single word and matches the
      // email field.
      const words = q.trim().split(/\s+/);
      filter.$and = words.map((word) => {
        // Escape regex special characters so a user typing "." or "*" can't break
        // the pattern. $& in the replacement means "the matched character".
        const safe = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = new RegExp(safe, "i"); // "i" = case-insensitive
        return {
          $or: [
            { firstName: pattern },
            { lastName: pattern },
            { email: pattern },
          ],
        };
      });
    }

    // Convert the bounds to numbers and only keep the ones that are real
    // numbers. Number(minElo) is NaN when minElo is missing, non-numeric text,
    // or an injected object like {$gt: ""}, so Number.isNaN filters those out.
    const min = Number(minElo);
    const max = Number(maxElo);
    const eloFilter = {};
    if (!Number.isNaN(min)) eloFilter.$gte = min; // $gte = greater than or equal
    if (!Number.isNaN(max)) eloFilter.$lte = max; // $lte = less than or equal
    if (Object.keys(eloFilter).length > 0) filter.elo = eloFilter;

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
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to search users" });
  }
}
