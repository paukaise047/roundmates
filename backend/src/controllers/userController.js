import User from '../models/User.js';

// GET /api/users/me
// Returns the logged-in user's profile fields (no password). The id is not in
// the URL; it comes from req.userId, which requireAuth read from the token.
export async function getMe(req, res) {
  try {
    // .select(...) only pulls the fields we want to expose. The password is
    // never included this way.
    const user = await User.findById(req.userId).select(
      'firstName lastName elo peakElo city createdAt'
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load user', error: error.message });
  }
}

// GET /api/users/:id/picture
// Streams the user's profile picture as raw image bytes. The browser requests
// this URL via <img src="...">, so we respond with the actual image, not JSON.
export async function getProfilePicture(req, res) {
  try {
    const user = await User.findById(req.params.id);

    if (!user || !user.profilePicture || !user.profilePicture.data) {
      return res.status(404).json({ message: 'No profile picture' });
    }

    res.set('Content-Type', user.profilePicture.contentType);
    res.send(user.profilePicture.data);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load picture', error: error.message });
  }
}
