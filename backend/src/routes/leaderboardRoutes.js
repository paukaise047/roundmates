import express from "express";
import requireAuth from "../middleware/authMiddleware.js";
import { getLeaderboard, getMyRank } from "../controllers/leaderboardController.js";

const router = express.Router();

/**
 * @openapi
 * /api/leaderboard:
 *   get:
 *     summary: Get the leaderboard (top 20, or friends)
 *     description: Returns players ordered from highest to lowest elo. By default this is the top 20 players overall; with scope=friends it is the logged-in user plus their accepted friends. Each entry also carries how the player's rank changed over the last 3 days (computed within the returned set). Profile pictures are inlined as a base64 data URI, or null if they have none.
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: scope
 *         schema:
 *           type: string
 *           enum: [global, friends]
 *         description: "global (default): top 20 overall. friends: the logged-in user plus their accepted friends."
 *     responses:
 *       200:
 *         description: The top 20 players.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                     description: The player's user id.
 *                   firstName:
 *                     type: string
 *                   lastName:
 *                     type: string
 *                   elo:
 *                     type: number
 *                   profilePicture:
 *                     type: string
 *                     nullable: true
 *                     description: A base64 image data URI, or null if the player has no picture.
 *                   rankChange:
 *                     type: number
 *                     description: Positions moved up (positive) or down (negative) over the last 3 days, within the returned set.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       500:
 *         description: Something went wrong while loading the leaderboard.
 */
router.get("/", requireAuth, getLeaderboard);

/**
 * @openapi
 * /api/leaderboard/me:
 *   get:
 *     summary: Get the logged-in user's own leaderboard row and global rank
 *     description: Returns the logged-in user's row plus their global rank (position among all players by elo). Used to pin "Your position" at the bottom of the leaderboard when the user is outside the top 20.
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: The logged-in user's row and rank.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 firstName:
 *                   type: string
 *                 lastName:
 *                   type: string
 *                 elo:
 *                   type: number
 *                 profilePicture:
 *                   type: string
 *                   nullable: true
 *                   description: A base64 image data URI, or null if the user has no picture.
 *                 rank:
 *                   type: number
 *                   description: The user's position among all players by elo (1 = highest).
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       404:
 *         description: The user was not found.
 *       500:
 *         description: Something went wrong while loading the rank.
 */
router.get("/me", requireAuth, getMyRank);

export default router;
