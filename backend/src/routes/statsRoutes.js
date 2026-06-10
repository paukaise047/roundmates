import express from 'express';
import { getMyStats } from '../controllers/statsController.js';
import requireAuth from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * /api/users/me/stats:
 *   get:
 *     summary: Get the logged-in user's profile stats
 *     description: Computes stats for the profile page (e.g. games played). The user is identified by the session token, not by an id in the URL.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: The logged-in user's stats.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       500:
 *         description: Something went wrong while loading the stats.
 */
router.get('/me/stats', requireAuth, getMyStats);

export default router;
