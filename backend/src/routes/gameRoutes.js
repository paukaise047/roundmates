import express from 'express';
import { getMyGames, getOpenGames, getLiveGames } from '../controllers/gameController.js';
import requireAuth from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * /api/games:
 *   get:
 *     summary: Get all open games the logged-in user can join
 *     description: Returns games with status "Open" that the user is not already part of, each with its spot and player list. Used by the Discover page. Requires a valid session token cookie.
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: A list of open games to join.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       500:
 *         description: Something went wrong while loading the games.
 */
router.get('/', requireAuth, getOpenGames);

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

/**
 * @openapi
 * /api/games/live:
 *   get:
 *     summary: Get open, upcoming games near a location (public)
 *     description: Returns games with status "Open" whose start time is in the future and whose spot is within ~30km of a center point, each with its spot and player list. The center comes from the optional lat/lng query params; if they are missing or invalid it defaults to Munich. Public — no session token required. Used by the landing page.
 *     parameters:
 *       - in: query
 *         name: lat
 *         schema: { type: number }
 *         description: Latitude of the search center (optional, defaults to Munich).
 *       - in: query
 *         name: lng
 *         schema: { type: number }
 *         description: Longitude of the search center (optional, defaults to Munich).
 *     tags:
 *       - Games/Rounds
 *     responses:
 *       200:
 *         description: A list of upcoming games near Munich.
 *       500:
 *         description: Something went wrong while loading the games.
 */
router.get('/live', getLiveGames);

export default router;
