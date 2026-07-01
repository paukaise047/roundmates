import express from "express";
import {
  updateFirstName,
  updateLastName,
  updatePhoneNr,
  updateEmail,
  updatePassword,
  updateProfilePicture,
} from "../controllers/settingsController.js";
import requireAuth from "../middleware/authMiddleware.js";

const router = express.Router();

/**
 * @openapi
 * /api/settings/first-name:
 *   put:
 *     summary: Update the logged-in user's first name
 *     description: Validates that the value is a non-empty name (letters, spaces, hyphens, apostrophes) and saves it.
 *     tags:
 *       - Settings
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *     responses:
 *       200:
 *         description: The updated first name.
 *       400:
 *         description: The first name is missing or invalid.
 *       401:
 *         description: No session token was sent, or the token is invalid.
 *       404:
 *         description: The logged-in user was not found.
 *       500:
 *         description: Something went wrong while updating.
 */
router.put("/update-first-name", requireAuth, updateFirstName);

/**
 * @openapi
 * /api/settings/last-name:
 *   put:
 *     summary: Update the logged-in user's last name
 *     description: Validates that the value is a non-empty name (letters, spaces, hyphens, apostrophes) and saves it.
 *     tags:
 *       - Settings
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               lastName:
 *                 type: string
 *     responses:
 *       200:
 *         description: The updated last name.
 *       400:
 *         description: The last name is missing or invalid.
 *       401:
 *         description: No session token was sent, or the token is invalid.
 *       404:
 *         description: The logged-in user was not found.
 *       500:
 *         description: Something went wrong while updating.
 */
router.put("/update-last-name", requireAuth, updateLastName);

/**
 * @openapi
 * /api/settings/update-phone-number:
 *   put:
 *     summary: Update the logged-in user's phone number
 *     description: Validates that the value is a plausible phone number (an optional leading +, then 7-20 digits, spaces, hyphens or parentheses) and saves it.
 *     tags:
 *       - Settings
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               phoneNr:
 *                 type: string
 *     responses:
 *       200:
 *         description: The updated phone number.
 *       400:
 *         description: The phone number is missing or invalid.
 *       401:
 *         description: No session token was sent, or the token is invalid.
 *       404:
 *         description: The logged-in user was not found.
 *       500:
 *         description: Something went wrong while updating.
 */
router.put("/update-phone-number", requireAuth, updatePhoneNr);

/**
 * @openapi
 * /api/settings/update-email:
 *   put:
 *     summary: Update the logged-in user's email address
 *     description: Validates the email format and rejects it if a different user already uses that address, then saves it (lowercased).
 *     tags:
 *       - Settings
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email:
 *                 type: string
 *     responses:
 *       200:
 *         description: The updated email address.
 *       400:
 *         description: The email is missing or invalid.
 *       401:
 *         description: No session token was sent, or the token is invalid.
 *       404:
 *         description: The logged-in user was not found.
 *       409:
 *         description: The email is already used by another account.
 *       500:
 *         description: Something went wrong while updating.
 */
router.put("/update-email", requireAuth, updateEmail);

/**
 * @openapi
 * /api/settings/update-password:
 *   put:
 *     summary: Change the logged-in user's password
 *     description: Verifies the current password, then stores the new one (hashed). The new password must be at least 8 characters.
 *     tags:
 *       - Settings
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               currentPassword:
 *                 type: string
 *               newPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: The password was updated.
 *       400:
 *         description: A field is missing or the new password is too short.
 *       401:
 *         description: No session token was sent, the token is invalid, or the current password is wrong.
 *       404:
 *         description: The logged-in user was not found.
 *       500:
 *         description: Something went wrong while updating.
 */
router.put("/update-password", requireAuth, updatePassword);

/**
 * @openapi
 * /api/settings/update-profile-picture:
 *   put:
 *     summary: Replace the logged-in user's profile picture
 *     description: Accepts an image (max 5 MB) sent as multipart/form-data under the field name "file" and stores it on the user.
 *     tags:
 *       - Settings
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: The profile picture was updated.
 *       400:
 *         description: No image was sent, the file is not an image, or it is larger than 5 MB.
 *       401:
 *         description: No session token was sent, or the token is invalid.
 *       404:
 *         description: The logged-in user was not found.
 *       500:
 *         description: Something went wrong while updating.
 */
router.put("/update-profile-picture", requireAuth, updateProfilePicture);

export default router;
