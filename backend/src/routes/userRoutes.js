import express from 'express';
import { getMe } from '../controllers/userController.js';
import requireAuth from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * /api/users/me:
 *   get:
 *     summary: Get the logged-in user's profile
 *     description: Returns the logged-in user's fields (name, ELO, peak ELO, city) for the profile page. The user is identified by the session token, not by an id in the URL.
 *     security:
 *       - bearerAuth: []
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
router.get('/me', requireAuth, getMe);

export default router;
