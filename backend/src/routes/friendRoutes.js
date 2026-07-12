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


/**
 * @openapi
 * /api/friends:
 *   get:
 *     summary: List the logged-in user's accepted friends
 *     description: Returns the user's accepted friends, each with current ELO, peak ELO and when they last played. The optional sort query orders the list; "active" (default) puts the most recently active first, "elo" orders from highest ELO to lowest. Requires a valid session token cookie.
 *     tags:
 *       - Friends
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: sort
 *         schema: { type: string, enum: [active, elo] }
 *         description: How to order the friends (defaults to "active").
 *     responses:
 *       200:
 *         description: The user's accepted friends.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       500:
 *         description: Something went wrong while loading the friends.
 */
router.get('/', requireAuth, getFriends);

/**
 * @openapi
 * /api/friends/requests:
 *   get:
 *     summary: List the logged-in user's pending friend requests
 *     description: Returns pending requests split into "incoming" (requests the user can accept or decline, each with a mutual-friend count) and "sent" (requests the user has sent). Requires a valid session token cookie.
 *     tags:
 *       - Friends
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: The user's incoming and sent pending requests.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       500:
 *         description: Something went wrong while loading the requests.
 */
router.get('/requests', requireAuth, getRequests);

/**
 * @openapi
 * /api/friends/requests:
 *   post:
 *     summary: Send a friend request
 *     description: Sends a friend request from the logged-in user to another user. Fails if the target is the user themselves, or if a request or friendship already exists between them in either direction. The recipient is emailed a notification (a mail failure does not fail the request). Requires a valid session token cookie.
 *     tags:
 *       - Friends
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId]
 *             properties:
 *               userId: { type: string, description: "The id of the user to send the request to." }
 *     responses:
 *       201:
 *         description: The friend request was created.
 *       400:
 *         description: userId was missing, was the user's own id, or a request or friendship already exists.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       404:
 *         description: No user with that id.
 *       500:
 *         description: Something went wrong while sending the request.
 */
router.post('/requests', requireAuth, sendRequest);

/**
 * @openapi
 * /api/friends/requests/{id}/accept:
 *   post:
 *     summary: Accept an incoming friend request
 *     description: Accepts a pending friend request, turning it into an accepted friendship. Only the request's recipient may accept it. Requires a valid session token cookie.
 *     tags:
 *       - Friends
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *         description: The id of the friend request to accept.
 *     responses:
 *       200:
 *         description: The request was accepted.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       404:
 *         description: No pending request with that id that the user may accept.
 *       500:
 *         description: Something went wrong while accepting the request.
 */
router.post('/requests/:id/accept', requireAuth, acceptRequest);

/**
 * @openapi
 * /api/friends/requests/{id}:
 *   delete:
 *     summary: Decline or cancel a friend request
 *     description: Deletes a pending friend request. The recipient uses this to decline an incoming request; the requester uses it to cancel one they sent. Requires a valid session token cookie.
 *     tags:
 *       - Friends
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *         description: The id of the friend request to remove.
 *     responses:
 *       200:
 *         description: The request was removed.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       404:
 *         description: No pending request with that id that the user may remove.
 *       500:
 *         description: Something went wrong while removing the request.
 */
router.delete('/requests/:id', requireAuth, declineRequest);

/**
 * @openapi
 * /api/friends/recently-played-with:
 *   get:
 *     summary: List players from recent games the user is not yet connected to
 *     description: Returns the other players (teammates and opponents) from the logged-in user's last 10 games whom the user is not already connected to — no existing friendship and no pending request in either direction. Used by the "Add" list. Requires a valid session token cookie.
 *     tags:
 *       - Friends
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Players from recent games the user can add.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       500:
 *         description: Something went wrong while loading the players.
 */
router.get('/recently-played-with', requireAuth, getRecentlyPlayedWith);

/**
 * @openapi
 * /api/friends/{userId}/games:
 *   get:
 *     summary: Get a friend's recent games and shared-game stats
 *     description: Returns the friend's last 5 games (each summarized from the friend's point of view), a W/L results list, when and where their last game was, and their total games played. Only works if the logged-in user and the target user are accepted friends. Requires a valid session token cookie.
 *     tags:
 *       - Friends
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string }
 *         description: The id of the friend whose games to load.
 *     responses:
 *       200:
 *         description: The friend's recent games and stats.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       404:
 *         description: The logged-in user is not friends with this user.
 *       500:
 *         description: Something went wrong while loading the friend's games.
 */
router.get('/:userId/games', requireAuth, getFriendGames);

/**
 * @openapi
 * /api/friends/{userId}:
 *   delete:
 *     summary: Remove an existing friend
 *     description: Deletes the accepted friendship between the logged-in user and the given user, in either direction. Requires a valid session token cookie.
 *     tags:
 *       - Friends
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string }
 *         description: The id of the friend to remove.
 *     responses:
 *       200:
 *         description: The friend was removed.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       404:
 *         description: No friendship exists with this user.
 *       500:
 *         description: Something went wrong while removing the friend.
 */
router.delete('/:userId', requireAuth, removeFriend);

export default router;
