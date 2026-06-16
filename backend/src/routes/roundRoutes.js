import express from 'express';
import { saveRounds, getRounds } from '../controllers/roundController.js';
import requireAuth from '../middleware/authMiddleware.js';

const router = express.Router({ mergeParams: true });

/**
 * @openapi
 * /api/games/{gameId}/rounds:
 *   post:
 *     summary: Save all rounds for a game (host only)
 *     description: Replaces all existing rounds with the submitted list. isDraft=true means "Save draft"; isDraft=false means "Enter results" and allows other players to confirm.
 *     tags:
 *       - Games/Rounds
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: gameId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               isDraft:
 *                 type: boolean
 *                 example: true
 *               rounds:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     roundNumber:
 *                       type: integer
 *                       example: 1
 *                     scoreTeamA:
 *                       type: integer
 *                       example: 11
 *                     scoreTeamB:
 *                       type: integer
 *                       example: 7
 *                     teamA:
 *                       type: array
 *                       items:
 *                         type: string
 *                       example: ["userId1", "userId2"]
 *                     teamB:
 *                       type: array
 *                       items:
 *                         type: string
 *                       example: ["userId3", "userId4"]
 *     responses:
 *       201:
 *         description: Rounds saved successfully.
 *       403:
 *         description: Caller is not part of this game or not the host.
 *       500:
 *         description: Something went wrong.
 */
router.post('/', requireAuth, saveRounds);

/**
 * @openapi
 * /api/games/{gameId}/rounds:
 *   get:
 *     summary: Get all rounds for a game
 *     description: Returns all rounds with their teams and player names. Available to all participants.
 *     tags:
 *       - Games/Rounds
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: gameId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of rounds with teams and players.
 *       403:
 *         description: Caller is not part of this game.
 *       500:
 *         description: Something went wrong.
 */
router.get('/', requireAuth, getRounds);

export default router;
