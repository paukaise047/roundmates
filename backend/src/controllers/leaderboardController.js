import User from "../models/User.js";

export async function getLeaderboard(req, res) {
  try {
    // -_id leaves the id out of the result so it never reaches the client.
    // We do pull in profilePicture so we can inline the image below.
    const leaders = await User.find()
      .sort({ elo: -1 })
      .limit(20)
      .select("-_id firstName lastName elo profilePicture");

    const result = leaders.map((user) => {
      const picture = user.profilePicture;

      // Encode the image bytes as a base64 data URI, or null if there is none.
      let profilePicture = null;
      if (picture && picture.data) {
        const base64 = picture.data.toString("base64");
        profilePicture = `data:${picture.contentType};base64,${base64}`;
      }

      return {
        firstName: user.firstName,
        lastName: user.lastName,
        elo: user.elo,
        profilePicture,
      };
    });

    res.status(200).json(result);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to load leaderboard", error: error.message });
  }
}
