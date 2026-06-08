import express from 'express';
import { getMyGames } from '../controllers/gameController.js';

const router = express.Router();

/**
 * @openapi
 * /api/games/mine:
 *   get:
 *     summary: Get all games the current (demo) user takes part in
 *     description: Returns the user's games with their spot and player list. Used by the "My Games" page.
 *     responses:
 *       200:
 *         description: A list of the user's games.
 *       500:
 *         description: Something went wrong while loading the games.
 */
router.get('/mine', getMyGames);

export default router;
