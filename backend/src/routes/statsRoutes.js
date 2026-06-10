import express from 'express';
import { getMyStats, getMyPremiumStats } from '../controllers/statsController.js';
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

/**
 * @openapi
 * /api/users/me/premium-stats:
 *   get:
 *     summary: Get the logged-in user's premium-only profile stats
 *     description: Computes stats only shown to premium users (e.g. global rank). The frontend only calls this when the user is premium. The user is identified by the session token, not by an id in the URL.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: The logged-in user's premium stats.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       500:
 *         description: Something went wrong while loading the premium stats.
 */
router.get('/me/premium-stats', requireAuth, getMyPremiumStats);

export default router;
