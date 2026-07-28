import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { serialize } from "cookie";

import User from "../models/User.js";
import { FRONTEND_URL, JWT_SECRET, TOKEN_EXPIRES_IN } from "../config.js";
import {
  validateName,
  validateEmail,
  validatePhoneNr,
  validatePassword,
} from "../utils/validators.js";
import {
  sendResetPasswordEmail,
  sendVerifyEmail,
} from "../services/emailService.js";
import { processProfilePicture } from "../utils/profilePicture.js";

export async function login(req, res) {
  try {
    const { email, password } = req.body;

    // Also checking the type blocks NoSQL operator injection.
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email ||
      !password
    ) {
      return res
        .status(400)
        .json({ message: "Email address or password was not provided." });
    }

    // Exclude the profile-picture blob: login only needs the password hash and
    // isVerified, so there's no reason to pull up to ~2.8 MB from Atlas.
    const user = await User.findOne({ email: email }).select("-profilePicture");

    if (!user) {
      return res
        .status(401)
        .json({ message: "Email or password is incorrect." });
    }

    const correctPassword = await bcrypt.compare(password, user.password);
    if (!correctPassword) {
      return res
        .status(401)
        .json({ message: "Email or password is incorrect." });
    }

    const sessionCookie = buildSessionCookie(
      user._id,
      user.isVerified,
      TOKEN_EXPIRES_IN,
    );
    res.setHeader("Set-Cookie", sessionCookie);
    return res
      .status(200)
      .json({ message: "Login Successful!", isVerified: user.isVerified });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

export async function register(req, res) {
  try {
    const { firstName, lastName, email, password, phoneNr } = req.body;

    // Craft individual error message
    if (!firstName) {
      return res.status(400).json({ message: "First name is required." });
    }
    if (!lastName) {
      return res.status(400).json({ message: "Last name is required." });
    }
    if (!email) {
      return res.status(400).json({ message: "Email is required." });
    }
    if (!password) {
      return res.status(400).json({ message: "Password is required." });
    }
    if (!phoneNr) {
      return res.status(400).json({ message: "Phone number is required." });
    }

    const firstNameError = validateName(firstName);
    if (firstNameError) {
      return res
        .status(400)
        .json({ message: firstNameError.replace("Name", "First name") });
    }
    const lastNameError = validateName(lastName);
    if (lastNameError) {
      return res
        .status(400)
        .json({ message: lastNameError.replace("Name", "Last name") });
    }

    // These messages already name their field ("Email...", "Phone number...",
    // "Password..."), so the first non-null one can be sent back as-is.
    const inputError =
      validateEmail(email) ||
      validatePhoneNr(phoneNr) ||
      validatePassword(password);
    if (inputError) {
      return res.status(400).json({ message: inputError });
    }

    // Existence check only — fetch just the id, never the profile-picture blob.
    const existingUser = await User.findOne({ email: email }).select("_id");

    if (existingUser) {
      return res.status(409).json({ message: "Email is already used." });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // The profile picture is optional. Only build it when a file was actually
    // uploaded; otherwise profilePicture stays undefined and the account is
    // created without one. If a file IS sent, it still has to be a valid image.
    let profilePicture = undefined;
    if (req.files && req.files.file) {
      const { data, mimetype, size } = req.files.file;

      // Only allow images, and cap the size at 5 MB.
      // mimetype looks like "image/png" / "image/jpeg"; size is in bytes.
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

      // Downscale + re-encode to a small WebP before storing. A throw here
      // means the bytes weren't a decodable image, so reject the upload.
      try {
        profilePicture = await processProfilePicture(data);
      } catch {
        return res
          .status(400)
          .json({ message: "Profile picture must be a valid image." });
      }
    }

    const newUser = await User.create({
      firstName: firstName,
      lastName: lastName,
      email: email,
      password: passwordHash,
      phoneNr: phoneNr,
      profilePicture: profilePicture,
    });

    const verifyToken = await buildEmailVerificationToken(newUser);
    const verifyUrl = `${FRONTEND_URL}/verify-email?token=${verifyToken}`;

    await sendVerifyEmail(newUser, verifyUrl);
    // A freshly created account is never verified yet.
    const sessionCookie = buildSessionCookie(
      newUser._id,
      false,
      TOKEN_EXPIRES_IN,
    );
    res.setHeader("Set-Cookie", sessionCookie);
    return res.status(201).json({
      message: "User created successfully. Waiting for email verification.",
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: "Invalid registration details." });
    }

    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

export async function forgotPassword(req, res) {
  try {
    const { email } = req.body;

    if (typeof email !== "string" || !email) {
      return res
        .status(400)
        .json({ message: "Email address was not provided." });
    }

    const user = await User.findOne({ email }).select("-profilePicture");

    if (!user) {
      return res.status(200).json({
        message:
          "If the account exists, an email with the reset link has been sent",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    user.resetPasswordToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");
    user.resetPasswordTokenExpires = new Date(Date.now() + 60 * 60 * 1000);

    await user.save();

    const resetUrl = `${FRONTEND_URL}/reset-password?token=${resetToken}`;

    await sendResetPasswordEmail(user, resetUrl);
    return res.status(200).json({
      message:
        "If the account exists, an email with the reset link has been sent",
    });
  } catch {
    res.status(500).json({ message: "Internal Server error" });
  }
}

export async function resetPassword(req, res) {
  try {
    const { token, password } = req.body;

    if (!token) {
      return res.status(400).json({ message: "Reset token was not provided." });
    }

    if (!password) {
      return res
        .status(400)
        .json({ message: "New Password was not provided." });
    }

    const inputError = validatePassword(password);
    if (inputError) {
      return res.status(400).json({ message: inputError });
    }

    const hash = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hash,
      resetPasswordTokenExpires: { $gt: new Date() },
    }).select("-profilePicture");

    if (!user) {
      return res
        .status(400)
        .json({ message: "Reset Link is invalid or has expired" });
    }

    user.password = await bcrypt.hash(password, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordTokenExpires = undefined;

    await user.save();

    return res.status(200).json({ message: "Password successfully updated" });
  } catch {
    return res.status(500).json({ message: "Internal Server Error" });
  }
}

export async function verifyEmail(req, res) {
  try {
    const { token } = req.body;

    if (!token) {
      return res
        .status(400)
        .json({ message: "No verification token was provided." });
    }
    const hash = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      verifyEmailToken: hash,
      verifyEmailTokenExpires: { $gt: new Date() },
    }).select("-profilePicture");

    if (!user) {
      return res
        .status(400)
        .json({ message: "Verification link is invalid or has expired." });
    }

    user.isVerified = true;
    user.verifyEmailToken = undefined;
    user.verifyEmailTokenExpires = undefined;

    await user.save();

    // Issue a fresh session cookie carrying isVerified: true, so the user is
    // immediately logged in and verified.
    const sessionCookie = buildSessionCookie(user._id, true, TOKEN_EXPIRES_IN);
    res.setHeader("Set-Cookie", sessionCookie);
    return res
      .status(200)
      .json({ message: "Email was successfully verified.", isVerified: true });
  } catch {
    return res.status(500).json({ message: "Internal Server Error" });
  }
}

export function logout(req, res) {
  // Overwrite the cookie with an empty, already-expired one (maxAge: 0).
  const sessionCookie = buildSessionCookie("", false, 0);
  res.setHeader("Set-Cookie", sessionCookie);
  res.status(200).json({ message: "Successfully logged out." });
}

// Sends a new verification email to the logged-in user.
export async function resendVerification(req, res) {
  try {
    const user = await User.findById(req.userId).select("-profilePicture");
    if (!user) {
      return res.status(401).json({ message: "Not logged in." });
    }
    if (user.isVerified) {
      return res.status(400).json({ message: "Email is already verified." });
    }

    const verifyToken = await buildEmailVerificationToken(user);
    const verifyUrl = `${FRONTEND_URL}/verify-email?token=${verifyToken}`;

    await sendVerifyEmail(user, verifyUrl);
    return res.status(200).json({ message: "Verification email sent." });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}

// Signs a session JWT for the user and returns it as a serialized
// Bakes in both user Id and verification status for frontend route protection
function buildSessionCookie(userId, isVerified, expiresIn) {
  const sessionToken = jwt.sign(
    { userId: userId, isVerified: isVerified },
    JWT_SECRET,
    {
      expiresIn: expiresIn,
    },
  );
  return serialize("sessionToken", sessionToken, {
    httpOnly: true,
    // Currently only http because not all browsers acknowledge localhost as secure.
    secure: false,
    sameSite: "strict",
    maxAge: expiresIn,
    path: "/",
  });
}

// Creates a random token, that is hashed to verify email against
async function buildEmailVerificationToken(user) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  user.verifyEmailToken = crypto
    .createHash("sha256")
    .update(rawToken)
    .digest("hex");

  user.verifyEmailTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await user.save();
  return rawToken;
}
