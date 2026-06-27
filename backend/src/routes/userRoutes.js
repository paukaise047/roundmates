import express from "express";
import {
  getMe,
  deleteMe,
  getProfilePicture,
  searchUsers,
} from "../controllers/userController.js";
import requireAuth from "../middleware/authMiddleware.js";

const router = express.Router();

/**
 * @openapi
 * /api/users/me:
 *   get:
 *     summary: Get the logged-in user's profile
 *     description: Returns the logged-in user's fields (name, ELO, peak ELO, city) for the profile page. The user is identified by the session token, not by an id in the URL.
 *     tags:
 *       - Users
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: The logged-in user's profile.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       404:
 *         description: The logged-in user was not found.
 *       500:
 *         description: Something went wrong while loading the user.
 */
router.get("/me", requireAuth, getMe);

router.delete("/me", requireAuth, deleteMe);

/**
 * @openapi
 * /api/users/search:
 *   get:
 *     summary: Search for players by name and/or ELO
 *     description: Finds players by name (case-insensitive) and/or ELO range. Each result includes the caller's relationship to it (none, friends, pending_sent, pending_received). The caller is excluded from results.
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *       - in: query
 *         name: minElo
 *         schema:
 *           type: integer
 *       - in: query
 *         name: maxElo
 *         schema:
 *           type: integer
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [elo]
 *     responses:
 *       200:
 *         description: Matching players with a relationship label.
 *       401:
 *         description: No session token was sent, or the token is invalid.
 *       500:
 *         description: Something went wrong while searching.
 */
// Must be declared before "/:id/picture", otherwise "search" is read as an id.
router.get("/search", requireAuth, searchUsers);

/**
 * @openapi
 * /api/users/{id}/picture:
 *   get:
 *     summary: Get a user's profile picture
 *     description: Returns the raw image bytes stored in MongoDB. Used as img src.
 *     tags:
 *       - Users
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: The image bytes with matching Content-Type header.
 *       404:
 *         description: No user or no picture stored.
 */
router.get("/:id/picture", getProfilePicture);

export default router;
