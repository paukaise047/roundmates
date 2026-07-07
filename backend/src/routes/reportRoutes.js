import express from 'express';
import requireAuth from '../middleware/authMiddleware.js';
import { createReport } from '../controllers/reportController.js';

const router = express.Router();

/**
 * @openapi
 * /api/reports:
 *   post:
 *     summary: Report a player for a specific game
 *     description: Any participant of a game can report another participant of that same game (e.g. suspected cheating, unsportsmanlike behavior). There is no automated action — the admin team reviews reports individually.
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - reportedUser
 *               - gameSession
 *               - category
 *               - description
 *             properties:
 *               reportedUser:
 *                 type: string
 *               gameSession:
 *                 type: string
 *               category:
 *                 type: string
 *                 enum: [FalseResult, UnsportsmanlikeBehavior, Harassment, Other]
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Report submitted.
 *       400:
 *         description: Missing or invalid fields.
 *       403:
 *         description: Reporter or reported player is not part of this game.
 *       500:
 *         description: Something went wrong.
 */
router.post('/', requireAuth, createReport);

export default router;
