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

export async function login(req, res) {
  try {
    const { email, password } = req.body;

    // Require both to be non-empty strings. Checking the type (not just
    // truthiness) blocks NoSQL operator injection: a body like
    // {"email": {"$ne": null}} would otherwise reach findOne as an object and
    // be read by Mongo as the "$ne" operator instead of a plain value.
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

    const user = await User.findOne({ email: email });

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

    if (!user.isVerified) {
      return res
        .status(403)
        .json({ message: "Please verify email, before logging in." });
    }
    const sessionCookie = buildSessionCookie(user._id, TOKEN_EXPIRES_IN);
    res.setHeader("Set-Cookie", sessionCookie);
    return res.status(200).json({ message: "Login Successful!" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

export async function register(req, res) {
  try {
    const { firstName, lastName, email, password, phoneNr } = req.body;

    // Check each required field on its own so we can tell the user exactly
    // which one is missing instead of one generic "information is incomplete".
    // The profile picture is optional, so it is not checked here.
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

    // Reuse the same validators the settings endpoints use, so a name, email
    // or phone number that is rejected later cannot get in here either.
    // firstName and lastName share validateName, whose message starts with
    // "Name". We swap that word so the user knows which name field failed.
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

    const existingUser = await User.findOne({ email: email });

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

      profilePicture = { data: data, contentType: mimetype };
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

    // Same guard as login: email must be a non-empty string, so an object like
    // {"$ne": null} can't inject a Mongo operator and steer the reset onto
    // whichever account happens to match first.
    if (typeof email !== "string" || !email) {
      return res
        .status(400)
        .json({ message: "Email address was not provided." });
    }

    const user = await User.findOne({ email });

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
    });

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
      $gt: { verifyEmailTokenExpires: new Date() },
    });

    if (!user) {
      return res
        .status(400)
        .json({ message: "Verification link is invalid or has expired." });
    }

    user.isVerified = true;
    user.verifyEmailToken = undefined;
    user.verifyEmailTokenExpires = undefined;

    await user.save();
    return res
      .status(200)
      .json({ message: "Email was successfully verified." });
  } catch {
    return res.status(500).json({ message: "Internal Server Error" });
  }
}

export function logout(req, res) {
  // Overwrite the cookie with an empty, already-expired one (maxAge: 0).
  // The options must match buildSessionCookie's, or the browser won't
  // treat it as the same cookie and won't clear it.
  const sessionCookie = buildSessionCookie("", 0);
  res.setHeader("Set-Cookie", sessionCookie);
  res.status(200).json({ message: "Successfully logged out." });
}

// Signs a session JWT for the user and returns it as a serialized
// Set-Cookie header string (an httpOnly cookie named sessionToken).
function buildSessionCookie(userId, expiresIn) {
  const sessionToken = jwt.sign({ userId: userId }, JWT_SECRET, {
    expiresIn: expiresIn,
  });
  return serialize("sessionToken", sessionToken, {
    httpOnly: true,
    // Currently only http and not all browsers acknowledge localhost as secure. There false for now
    secure: false,
    sameSite: "strict",
    maxAge: expiresIn,
    path: "/",
  });
}

// Creates a random token, that is hashed to verify the sent email against
// similar to forgot password
async function buildEmailVerificationToken(user) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  user.verifyEmailToken = crypto
    .createHash("sha256")
    .update(rawToken)
    .digest("hex");

  //valid for 24 hours
  user.verifyEmailTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await user.save();
  return rawToken;
}
