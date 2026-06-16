import express from 'express';
import { getMyGames } from '../controllers/gameController.js';
import requireAuth from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * /api/games/mine:
 *   get:
 *     summary: Get all games the logged-in user takes part in
 *     description: Returns the user's games with their spot and player list. Used by the "My Games" page. Requires a valid session token cookie.
 *     tags:
 *       - Games/Rounds
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: A list of the user's games.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       500:
 *         description: Something went wrong while loading the games.
 */
router.get('/mine', requireAuth, getMyGames);

export default router;
