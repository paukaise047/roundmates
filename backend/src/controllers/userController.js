import User from "../models/User.js";

// GET /api/users/me
// Returns the logged-in user's profile fields (no password). The id is not in
// the URL; it comes from req.userId, which requireAuth read from the token.
export async function getMe(req, res) {
  try {
    // .select(...) only pulls the fields we want to expose. The password is
    // never included this way.
    const user = await User.findById(req.userId).select(
      "firstName lastName elo peakElo city profilePictureUrl createdAt",
    );

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json(user);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to load user", error: error.message });
  }
}
