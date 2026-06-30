import express from 'express';
import {
  getFriends,
  getRequests,
  sendRequest,
  acceptRequest,
  declineRequest,
  removeFriend,
  getFriendGames,
  getRecentlyPlayedWith,
} from '../controllers/friendController.js';
import requireAuth from '../middleware/authMiddleware.js';

const router = express.Router();

// IMPORTANT: order matters. Express matches routes top to bottom, so the fixed
// paths ("/requests", "/recently-played-with") must come BEFORE the dynamic
// "/:userId" routes. Otherwise "/requests" would be read as a userId.

// GET /api/friends — list my accepted friends (?sort=active|elo)
router.get('/', requireAuth, getFriends);

// GET /api/friends/requests — my pending requests, split into incoming/sent
router.get('/requests', requireAuth, getRequests);

// POST /api/friends/requests — send a friend request, body { userId }
router.post('/requests', requireAuth, sendRequest);

// POST /api/friends/requests/:id/accept — accept an incoming request
router.post('/requests/:id/accept', requireAuth, acceptRequest);

// DELETE /api/friends/requests/:id — decline (recipient) or cancel (requester)
router.delete('/requests/:id', requireAuth, declineRequest);

// GET /api/friends/recently-played-with — other players from my last 10 games I am not connected to
router.get('/recently-played-with', requireAuth, getRecentlyPlayedWith);

// GET /api/friends/:userId/games — a friend's recent games + head-to-head
router.get('/:userId/games', requireAuth, getFriendGames);

// DELETE /api/friends/:userId — remove an existing friend
router.delete('/:userId', requireAuth, removeFriend);

export default router;
