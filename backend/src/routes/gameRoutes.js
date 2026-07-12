import express from "express";
import {
  getMyGames,
  getOpenGames,
  getLiveGames,
  getGameById,
  createGame,
  leaveGame,
  joinGame,
  getHostEligibility,
  advanceGameForDemo,
} from "../controllers/gameController.js";
import requireAuth from "../middleware/authMiddleware.js";
import { reportMissingRound } from "../controllers/roundController.js";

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
router.get("/", requireAuth, getOpenGames);

/**
 * @openapi
 * /api/games:
 *   post:
 *     summary: Create a new game
 *     description: Creates a new Spot, GameSession and the host's GameParticipation in one request. The logged-in user becomes the host. For Elo games the ELO band is derived from the host's ELO (±100). Requires a valid session token cookie.
 *     tags:
 *       - Games/Rounds
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [scheduledAt, gameType, spot]
 *             properties:
 *               scheduledAt: { type: string, format: date-time, description: "ISO start time of the game." }
 *               gameType: { type: string, enum: [Casual, Elo] }
 *               bringsSet: { type: boolean }
 *               proOnly: { type: boolean }
 *               sharesPhoneNumber: { type: boolean }
 *               spot:
 *                 type: object
 *                 required: [name, address, latitude, longitude]
 *                 properties:
 *                   name: { type: string }
 *                   address: { type: string }
 *                   latitude: { type: number }
 *                   longitude: { type: number }
 *     responses:
 *       201:
 *         description: The game was created.
 *       400:
 *         description: The request body was missing or invalid.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       500:
 *         description: Something went wrong while creating the game.
 */
router.post("/", requireAuth, createGame);

/**
 * @openapi
 * /api/games/{id}/join:
 *   post:
 *     summary: Join an existing game
 *     description: Adds the logged-in user to the game as a normal player (not the host). Sets the game to "Full" when the 4th player joins. Requires a valid session token cookie.
 *     tags:
 *       - Games/Rounds
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *         description: The id of the game to join.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               bringsSet: { type: boolean }
 *               sharesPhoneNumber: { type: boolean }
 *     responses:
 *       201:
 *         description: The user joined the game.
 *       400:
 *         description: The game is already full, or the user is already in it.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       404:
 *         description: No game with that id.
 *       500:
 *         description: Something went wrong while joining the game.
 */
router.post("/:id/join", requireAuth, joinGame);

/**
 * @openapi
 * /api/games/{id}/leave:
 *   post:
 *     summary: Leave a game
 *     description: Removes the logged-in user from the game. If the user is the host, the host role is transferred to the earliest remaining joiner. If the user is the last player, the game (GameSession and its Spot) is deleted. If the game was "Full", it returns to "Open". Requires a valid session token cookie.
 *     tags:
 *       - Games/Rounds
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *         description: The id of the game to leave.
 *     responses:
 *       200:
 *         description: The user left the game.
 *       400:
 *         description: The user is not in this game, or the game is already finished.
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       404:
 *         description: No game with that id.
 *       500:
 *         description: Something went wrong while leaving the game.
 */
router.post("/:id/leave", requireAuth, leaveGame);

// DEMO ONLY: advance a game past its current review window (skips the timer wait
// so we can show the enter-results flow live). Guarded by DEMO_MODE in the controller.
router.post("/:id/demo-advance", requireAuth, advanceGameForDemo);

/**
 * @openapi
 * /api/games/mine:
 *   get:
 *     summary: Get all games the logged-in user takes part in
 *     description: Returns the user's games with their spot, player list, and rounds (each round's score and the two teams with their players). Used by the "My Games" page. Requires a valid session token cookie.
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
router.get("/mine", requireAuth, getMyGames);

/**
 * @openapi
 * /api/games/host-eligibility:
 *   get:
 *     summary: Whether the logged-in user may host another game
 *     description: Returns whether the user can host a new game right now. Free users may host up to 3 games per calendar month; Premium users are unlimited. Used to block the "Host a game" button before the user tries. Requires a valid session token cookie.
 *     tags:
 *       - Games/Rounds
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: The user's host eligibility (isPremium, canHost, limit, hostedThisMonth, remaining).
 *       401:
 *         description: No session token was sent, or the token is invalid or expired.
 *       500:
 *         description: Something went wrong while loading host eligibility.
 */
router.get("/host-eligibility", requireAuth, getHostEligibility);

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
router.get("/live", getLiveGames);

/**
 * @openapi
 * /api/games/{id}:
 *   get:
 *     summary: Get one game's public details (public)
 *     description: Returns a single game with its spot and player list, so a shared game link can show a preview to a logged-out visitor. Public — no session token required. Registered after the literal GET routes so "/mine", "/live" and "/host-eligibility" are matched first.
 *     tags:
 *       - Games/Rounds
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *         description: The id of the game to load.
 *     responses:
 *       200:
 *         description: The game's public details.
 *       404:
 *         description: No game with that id.
 *       500:
 *         description: Something went wrong while loading the game.
 */
router.get("/:id", getGameById);

router.post("/:gameId/report-missing-round", requireAuth, reportMissingRound);

export default router;
