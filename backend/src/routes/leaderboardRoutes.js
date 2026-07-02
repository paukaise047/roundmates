import express from "express";
import requireAuth from "../middleware/authMiddleware.js";
import { getLeaderboard } from "../controllers/leaderboardController.js";

const router = express.Router();

/**
 * @openapi
 * /api/leaderboard:
 *   get:
 *     summary: Get the top 20 players by elo
 *     description: Returns the 20 users with the highest elo, ordered from highest to lowest. Each player's profile picture is inlined as a base64 data URI, or null if they have none. User ids are not included.
 *     security:
 *       - cookieAuth: []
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
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       500:
 *         description: Something went wrong while loading the leaderboard.
 */
router.get("/", requireAuth, getLeaderboard);

export default router;
