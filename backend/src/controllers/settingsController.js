import bcrypt from "bcryptjs";

import User from "../models/User.js";
import {
  validateName,
  validateEmail,
  validatePhoneNr,
  validatePassword,
} from "../utils/validators.js";
import { processProfilePicture } from "../utils/profilePicture.js";

// PUT /api/settings/update-first-name
// Updates the logged-in user's first name after validating it.
export async function updateFirstName(req, res) {
  try {
    const { firstName } = req.body;

    const error = validateName(firstName);
    if (error) return res.status(400).json({ message: error });

    const user = await User.findByIdAndUpdate(
      req.userId,
      { firstName: firstName.trim() },
      { returnDocument: "after", projection: { profilePicture: 0 } },
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(200).json({ firstName: user.firstName });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to update first name" });
  }
}

// PUT /api/settings/update-last-name
// Updates the logged-in user's last name after validating it.
export async function updateLastName(req, res) {
  try {
    const { lastName } = req.body;

    const error = validateName(lastName);
    if (error) return res.status(400).json({ message: error });

    const user = await User.findByIdAndUpdate(
      req.userId,
      { lastName: lastName.trim() },
      { returnDocument: "after", projection: { profilePicture: 0 } },
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(200).json({ lastName: user.lastName });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to update last name" });
  }
}

// PUT /api/settings/update-phone-number
// Updates the logged-in user's phone number after validating it.
export async function updatePhoneNr(req, res) {
  try {
    const { phoneNr } = req.body;

    const error = validatePhoneNr(phoneNr);
    if (error) return res.status(400).json({ message: error });

    const user = await User.findByIdAndUpdate(
      req.userId,
      { phoneNr: phoneNr.trim() },
      { returnDocument: "after", projection: { profilePicture: 0 } },
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(200).json({ phoneNr: user.phoneNr });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to update phone number" });
  }
}

// PUT /api/settings/update-email
// Updates the logged-in user's email after validating it and making sure no
// other user already has that address.
export async function updateEmail(req, res) {
  try {
    const { email } = req.body;

    const error = validateEmail(email);
    if (error) return res.status(400).json({ message: error });

    // Store emails lowercased (the model does the same) to ensure uniqueness
    const normalized = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalized }).select("_id");
    if (existing && String(existing._id) !== String(req.userId)) {
      return res.status(409).json({ message: "Email is already used." });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      { email: normalized },
      { returnDocument: "after", projection: { profilePicture: 0 } },
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(200).json({ email: user.email });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to update email" });
  }
}

// PUT /api/settings/update-profile-picture
// Replaces the logged-in user's profile picture.
export async function updateProfilePicture(req, res) {
  try {
    const file = req.files?.file;
    if (!file) {
      return res.status(400).json({ message: "No image was uploaded." });
    }

    const { data, mimetype, size } = file;

    // Same rules as registration: only images, capped at 5 MB.
    // mimetype looks like "image/png"; size is in bytes.
    const MAX_PICTURE_SIZE = 5 * 1024 * 1024;
    if (!mimetype.startsWith("image/")) {
      return res
        .status(400)
        .json({ message: "Profile picture must be an image." });
    }
    if (size > MAX_PICTURE_SIZE) {
      return res
        .status(400)
        .json({ message: "Profile picture must be 5 MB or smaller." });
    }

    // Downscale + re-encode to a small WebP before storing. A throw here means
    // the bytes weren't a decodable image, so reject the upload.
    let picture;
    try {
      picture = await processProfilePicture(data);
    } catch {
      return res
        .status(400)
        .json({ message: "Profile picture must be a valid image." });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      { profilePicture: picture },
      // Don't return the blob we just wrote — we only respond with a message.
      { returnDocument: "after", projection: { profilePicture: 0 } },
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(200).json({ message: "Profile picture updated successfully." });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to update profile picture",
    });
  }
}

// PUT /api/settings/update-password
// Changes the logged-in user's password. The caller must prove they know the
// current password before we accept a new one.
export async function updatePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ message: "Both the current and new password are required." });
    }
    const error = validatePassword(newPassword);
    if (error) return res.status(400).json({ message: error });

    const user = await User.findById(req.userId).select("-profilePicture");
    if (!user) return res.status(404).json({ message: "User not found" });

    // bcrypt.compare hashes currentPassword and compares against stored hash
    const correctPassword = await bcrypt.compare(
      currentPassword,
      user.password,
    );
    if (!correctPassword) {
      return res
        .status(401)
        .json({ message: "Current password is incorrect." });
    }

    // Hash with 10 salt rounds, the same cost factor register uses.
    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.status(200).json({ message: "Password updated successfully." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to update password" });
  }
}
