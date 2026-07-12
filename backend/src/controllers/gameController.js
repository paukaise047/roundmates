import mongoose from "mongoose";
import GameParticipation from "../models/GameParticipation.js";
import Round from "../models/Round.js";
import GameSession from "../models/GameSession.js";
import User from "../models/User.js";
import {
  autoConfirmExpiredRounds,
  markNoResultsGames,
  deleteExpiredOpenGames,
  demoAdvanceGame,
} from "../services/gameProgress.js";
import { DEMO_MODE } from "../config.js";
import EloHistory from "../models/EloHistory.js";
import leaveGameById from "../services/leaveGame.js";
import { getHostEligibility as computeHostEligibility } from "../services/hostLimit.js";
import { stripHtml } from "../utils/sanitize.js";
import Spot from "../models/Spot.js";

// Fallback location if no location is passed to request
const MUNICH_CENTER = { latitude: 48.137, longitude: 11.575 };
// How far (in km) a spot may be from the passed center
const RADIUS_KM = 30;
const STARTING_ELO = 1000;

// Distance in kilometers between two { latitude, longitude } points, using the
// Haversine formula (the great-circle distance between two points on a sphere).
// Same formula as the frontend's lib/location.js; the backend has no shared geo
// helper and this is the only place that needs it, so we keep it local.
function distanceInKm(from, to) {
  const earthRadiusKm = 6371;
  const toRadians = (degrees) => (degrees * Math.PI) / 180;

  const dLat = toRadians(to.latitude - from.latitude);
  const dLng = toRadians(to.longitude - from.longitude);

  // `** 2` is exponentiation (the value squared); Math.sin/Math.cos expect radians.
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(dLng / 2) ** 2;

  return earthRadiusKm * 2 * Math.asin(Math.sqrt(a));
}

// GET /api/games/mine
// Returns every game the current user takes/took part in, including the
// spot and the full list of players and rounds
export async function getMyGames(req, res) {
  try {
    // Lazily auto-confirm any rounds older than 24h before loading games.
    await autoConfirmExpiredRounds();
    // Mark Full games where the host missed the results deadline.
    await markNoResultsGames();
    // Delete games that never filled up before their scheduled start time.
    await deleteExpiredOpenGames();

    // 1. Find the current user's participations and pull in the linked
    //    GameSession, and inside each session pull in its Spot.
    const myParticipations = await GameParticipation.find({
      user: req.userId,
    }).populate({ path: "gameSession", populate: { path: "spot" } });

    // 2. Build one result object per game. For each game we also load all of
    //    its participants (with a few user fields) for the player row.
    const games = await Promise.all(
      myParticipations
        // Skip participations whose game was deleted (populate gives null then).
        .filter((mine) => mine.gameSession)
        .map(async (mine) => {
          const session = mine.gameSession;

          const allParticipants = await GameParticipation.find({
            gameSession: session._id,
          }).populate("user", "firstName lastName elo email phoneNr");

          // Load all rounds once and derive the three status flags in JS.
          // .some() returns true as soon as one round matches the condition.
          // We also pull in each round's teams and the players on them, so the
          // same rounds array can be shaped into the response below.
          const rounds = await Round.find({ gameSession: session._id })
            .populate({
              path: "teams",
              populate: { path: "players", select: "firstName lastName" },
            })
            .sort({ roundNumber: 1 });

          // Query and store Elo change per gameSession and round
          let eloChange = null;
          // Map keyed by round id (as a string) -> that round's eloChange for
          // this user. A Map keeps lookups simple: eloChangeByRound.get(id).
          const eloChangeByRound = new Map();
          if (session.gameType === "Elo") {
            const roundIds = rounds.map((r) => r._id);
            const history = await EloHistory.find({
              user: req.userId,
              round: { $in: roundIds },
            });
            if (history.length > 0) {
              eloChange = history.reduce(
                (sum, entry) => sum + entry.eloChange,
                0,
              );
              // One history entry per round for this user. String(entry.round)
              // matches the String(round._id) key we look up further down.
              history.forEach((entry) => {
                eloChangeByRound.set(String(entry.round), entry.eloChange);
              });
            }
          }

          // Build the actual object
          return {
            id: session._id,
            scheduledAt: session.scheduledAt,
            status: session.status,
            gameType: session.gameType,
            minElo: session.minElo,
            maxElo: session.maxElo,
            spot: session.spot,
            isHost: mine.isHost,
            bringsSet: mine.bringsSet,
            eloChange,
            missingRoundReported: session.missingRoundReported || false,
            missingRoundComment: session.missingRoundComment || '',
            // Per-user flag: did I report vs. did anyone report
            // .some(...) over the ObjectId array since MongoDB ids don't
            // compare equal with === — they need string conversion first.
            missingRoundReportedByMe: (session.missingRoundReportedBy || []).some(
              (id) => String(id) === String(req.userId),
            ),
            players: allParticipants
              .filter((p) => p.user) // skip players whose user was deleted
              .map((p) => ({
                id: p.user._id,
                firstName: p.user.firstName,
                lastName: p.user.lastName,
                elo: p.user.elo,
                isHost: p.isHost,
                bringsSet: p.bringsSet,
                email: p.user.email,
                ...(p.sharesPhoneNumber && { phoneNr: p.user.phoneNr }),
              })),
            // the ?.guards a round that has no team yet (e.g. a draft)
            rounds: rounds.map((round) => ({
              id: round._id,
              roundNumber: round.roundNumber,
              scoreTeamA: round.scoreTeamA,
              scoreTeamB: round.scoreTeamB,
              phase: round.phase,
              // ?? null turns a missing Map lookup
              // (undefined) into null so the JSON field is always present.
              eloChange: eloChangeByRound.get(String(round._id)) ?? null,
              teamA: round.teams
                .find((t) => t.side === "A")
                ?.players.map((player) => ({
                  id: player._id,
                  firstName: player.firstName,
                  lastName: player.lastName,
                })),
              teamB: round.teams
                .find((t) => t.side === "B")
                ?.players.map((player) => ({
                  id: player._id,
                  firstName: player.firstName,
                  lastName: player.lastName,
                })),
            })),
          };
        }),
    );

    res.status(200).json(games);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to load games" });
  }
}

// GET /api/games
// Returns every game that is still "Open" (looking for players) that the current
// user is NOT already part of. Used by the Discover page so users can find games
// to join.
export async function getOpenGames(req, res) {
  try {
    // 1. Find the ids of the sessions the user already takes part in, so we can
    //    leave them out.
    const myGameIds = await GameParticipation.find({
      user: req.userId,
    }).distinct("gameSession");

    // 2. Look up the user's own ELO. We only show Elo games whose band the user
    //    fits into, so we need their rating to compare against.
    const me = await User.findById(req.userId).select("elo");
    const myElo = me.elo;

    // 3. Load all open, upcoming games the user is not in.
    //   filter for casual games or elo games where the users elo fits in
    const sessions = await GameSession.find({
      status: "Open",
      scheduledAt: { $gte: new Date() },
      _id: { $nin: myGameIds },
      $or: [
        { gameType: "Casual" },
        { gameType: "Elo", minElo: { $lte: myElo }, maxElo: { $gte: myElo } },
      ],
    })
      .populate("spot")
      .sort({ scheduledAt: 1 });

    // 4. For each game, also load its players (same approach as getMyGames).
    const games = await Promise.all(
      sessions.map(async (session) => {
        const allParticipants = await GameParticipation.find({
          gameSession: session._id,
        }).populate("user", "firstName lastName elo");

        return {
          id: session._id,
          scheduledAt: session.scheduledAt,
          status: session.status,
          gameType: session.gameType,
          minElo: session.minElo,
          maxElo: session.maxElo,
          proOnly: session.proOnly,
          spot: session.spot,
          players: allParticipants
            .filter((p) => p.user) // skip players whose user was deleted
            .map((p) => ({
              id: p.user._id,
              firstName: p.user.firstName,
              lastName: p.user.lastName,
              elo: p.user.elo,
              isHost: p.isHost,
              bringsSet: p.bringsSet,
            })),
        };
      }),
    );

    res.status(200).json(games);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to load games" });
  }
}

// POST /api/games
// Creates a new game with the logged in user as the host. This single request creates three documents:
//   1. a Spot (the place where the game is played),
//   2. a GameSession (the game itself, which references the spot),
//   3. a GameParticipation for the logged-in user, marked as the host.
// The host comes from the session token (req.userId), never from the body.
export async function createGame(req, res) {
  try {
    const {
      scheduledAt,
      gameType,
      bringsSet,
      proOnly,
      sharesPhoneNumber,
      spot,
    } = req.body;

    // --- Validation: return 400 with a clear message on bad input ---

    // new Date(undefined) is an "Invalid Date" and new Date(null) is 1970, so we
    // reject a missing value first, then check the parsed date is real.
    const startDate = new Date(scheduledAt);
    if (!scheduledAt || isNaN(startDate.getTime())) {
      return res
        .status(400)
        .json({ message: "A valid start time (scheduledAt) is required." });
    }

    // gameType must match the GameSession enum exactly.
    if (gameType !== "Casual" && gameType !== "Elo") {
      return res
        .status(400)
        .json({ message: 'gameType must be "Casual" or "Elo".' });
    }

    // The spot must be a complete object. Number.isFinite rejects NaN, strings and
    // Infinity, so a missing coordinate or "latitude": "abc" is caught here.
    if (
      !spot ||
      typeof spot.name !== "string" ||
      spot.name.trim() === "" ||
      typeof spot.address !== "string" ||
      spot.address.trim() === "" ||
      !Number.isFinite(spot.latitude) ||
      !Number.isFinite(spot.longitude)
    ) {
      return res.status(400).json({
        message:
          "A spot with name, address, latitude and longitude is required.",
      });
    }

    // --- Freemium limit / host-abuse suspension ---
    const eligibility = await computeHostEligibility(req.userId);
    if (!eligibility.canHost) {
      if (eligibility.reason === "hostBanned") {
        const untilDate = new Date(eligibility.hostBannedUntil).toLocaleDateString("en-GB");
        return res.status(403).json({
          message: `Hosting is disabled for your account until ${untilDate} because too many of your games ended without submitted results.`,
        });
      }
      return res.status(403).json({
        message:
          "Free players can host up to 3 games per month. Upgrade to Premium to host unlimited games.",
      });
    }

    // --- Pro-only games require a Premium host ---
    // above, so this costs no extra query.
    if (proOnly === true && !eligibility.isPremium) {
      return res.status(403).json({
        message:
          "Only Premium members can create Pro-only games. Upgrade to Premium to use this option.",
      });
    }

    // --- ELO band (only for Elo games) ---
    let minElo;
    let maxElo;
    if (gameType === "Elo") {
      const host = await User.findById(req.userId).select("elo");
      if (!host) {
        return res.status(404).json({ message: "Host user not found." });
      }
      minElo = host.elo - 100;
      maxElo = host.elo + 100;
    }

    // --- Create the documents in order: Spot -> GameSession -> GameParticipation ---
    // The session references the spot and the participation references the session,
    // so each must exist before the next is created.

    const newSpot = await Spot.create({
      name: stripHtml(spot.name),
      address: stripHtml(spot.address),
      latitude: spot.latitude,
      longitude: spot.longitude,
    });

    const newSession = await GameSession.create({
      scheduledAt: startDate,
      gameType,
      proOnly: proOnly === true, // coerce to a real boolean; a missing flag becomes false
      spot: newSpot._id,
      minElo, // undefined for Casual games
      maxElo, // undefined for Casual games
      createdBy: req.userId, // immutable record of who hosts this game (see hostLimit.js)
    });

    await GameParticipation.create({
      user: req.userId,
      gameSession: newSession._id,
      isHost: true,
      bringsSet: bringsSet === true,
      sharesPhoneNumber: sharesPhoneNumber === true,
      joinedAt: new Date(),
    });

    res.status(201).json({ message: "Game created successfully" });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to create game" });
  }
}

// GET /api/games/host-eligibility
// Tells the frontend whether the logged-in user may host another game, so the
// "Host a game" button can be blocked before the user tries.
export async function getHostEligibility(req, res) {
  try {
    const eligibility = await computeHostEligibility(req.userId);
    res.status(200).json(eligibility);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to load host eligibility",
    });
  }
}

// POST /api/games/:id/join
// Adds the logged-in user to an existing game as a normal player (not the host).
// The joining user comes from the session token (req.userId), like createGame.
export async function joinGame(req, res) {
  try {
    const gameId = req.params.id;
    const { bringsSet, sharesPhoneNumber } = req.body;

    // 404 if the id isn't a valid ObjectId or no game has it.
    if (!mongoose.Types.ObjectId.isValid(gameId)) {
      return res.status(404).json({ message: "Game not found." });
    }
    const session = await GameSession.findById(gameId);
    if (!session) {
      return res.status(404).json({ message: "Game not found." });
    }

    // 400 if the game is no longer open for joining. Only "Open" games are
    // still looking for players
    if (session.status !== "Open") {
      return res
        .status(400)
        .json({ message: "This game is no longer open to join." });
    }

    // 400 if the game's start time has already passed.
    if (session.scheduledAt < new Date()) {
      return res.status(400).json({
        message: "This game has already started and can no longer be joined.",
      });
    }

    // 400 if the user is already in this game.
    const existing = await GameParticipation.findOne({
      gameSession: gameId,
      user: req.userId,
    });
    if (existing) {
      return res.status(400).json({ message: "You are already in this game." });
    }

    // Pro-only games can only be joined by Premium members. We reuse the same
    // premium check the host limit uses, so the rule lives in one place.
    if (session.proOnly) {
      const { isPremium } = await computeHostEligibility(req.userId);
      if (!isPremium) {
        return res.status(403).json({
          message: "This is a Pro-only game. Upgrade to Premium to join.",
        });
      }
    }

    // 400 if the game is full. A game holds 4 players.
    const count = await GameParticipation.countDocuments({
      gameSession: gameId,
    });
    if (count >= 4) {
      return res.status(400).json({ message: "This game is already full." });
    }

    // 400 if user doesn't fit the elo range
    // Return appropriate comment if elo is too low or high
    if (session.gameType === "Elo") {
      const user = await User.findById(req.userId).select("elo");
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }
      if (user.elo < session.minElo) {
        return res.status(400).json({
          message: `Your Elo (${user.elo}) is below this game's range (${session.minElo}–${session.maxElo}). Browse another game or host your own.`,
        });
      }
      if (user.elo > session.maxElo) {
        return res.status(400).json({
          message: `Your Elo (${user.elo}) is above this game's range (${session.minElo}–${session.maxElo}). Browse another game or host your own.`,
        });
      }
    }

    // 400 if you are the last player, set is still needed
    // and you are not bringing one
    if (count + 1 === 4 && bringsSet !== true) {
      const someoneBringsSet = await GameParticipation.findOne({
        gameSession: gameId,
        bringsSet: true,
      });
      if (!someoneBringsSet) {
        return res.status(400).json({
          message:
            "You're the last player to join and no one is bringing a set. Please bring a set to join this game.",
        });
      }
    }

    // Add the player
    let mine;
    try {
      mine = await GameParticipation.create({
        user: req.userId,
        gameSession: gameId,
        isHost: false,
        bringsSet: bringsSet === true,
        sharesPhoneNumber: sharesPhoneNumber === true,
        joinedAt: new Date(),
      });
    } catch (err) {
      // 11000 is MongoDB's duplicate-key error code: the unique index fired because
      // this user already has a seat in this game. Treat it like the "already in"
      // check above. Anything else is a real failure, so re-throw to the outer catch.
      if (err.code === 11000) {
        return res.status(400).json({ message: "You are already in this game." });
      }
      throw err;
    }

    // Verify capacity AFTER inserting.
    const countAfter = await GameParticipation.countDocuments({
      gameSession: gameId,
    });
    if (countAfter > 4) {
      const firstFour = await GameParticipation.find({ gameSession: gameId })
        .sort({ joinedAt: 1, _id: 1 })
        .limit(4);
      // .some() with _id.equals() checks whether my new row is one of the first four.
      // ObjectId values must be compared with .equals(), not ===, since they are objects.
      const iAmIn = firstFour.some((p) => p._id.equals(mine._id));
      if (!iAmIn) {
        await GameParticipation.deleteOne({ _id: mine._id });
        return res.status(400).json({ message: "This game is already full." });
      }
    }

    // update game status
    if (countAfter >= 4) {
      await GameSession.findByIdAndUpdate(gameId, { status: "Full" });
    }

    res.status(201).json({ message: "You joined the game." });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to join the game" });
  }
}

// POST /api/games/:id/leave
// Removes the logged-in user from a game. Three cases beyond a plain delete:
//   - if the leaver is the host, the host role moves to the earliest remaining joiner,
//   - if the leaver is the last player, the whole game is torn down (session + spot),
//   - if the game was "Full", it goes back to "Open" so the freed slot is joinable.
// The leaving user comes from the session token (req.userId), like joinGame.
export async function leaveGame(req, res) {
  try {
    const gameId = req.params.id;

    await leaveGameById(gameId, req.userId);

    res.status(200).json({ message: "You left the game." });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error(error);
    res.status(500).json({ message: "Failed to leave the game." });
  }
}

// POST /api/games/:id/demo-advance  (DEMO ONLY)
// Advances one game past its current review window so we don't have to wait for
// the timer during a live demo. Guarded by DEMO_MODE, so once demo mode is off
// this endpoint refuses and stops being a usable shortcut.
export async function advanceGameForDemo(req, res) {
  try {
    if (!DEMO_MODE) {
      return res.status(403).json({ message: "Demo mode is off." });
    }
    // Only someone actually in this game may advance it.
    const participation = await GameParticipation.findOne({
      gameSession: req.params.id,
      user: req.userId,
    });
    if (!participation) {
      return res
        .status(403)
        .json({ message: "You are not part of this game." });
    }
    await demoAdvanceGame(req.params.id);
    res.status(200).json({ message: "Game advanced." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to advance the game." });
  }
}

// GET /api/games/:id
// Public: returns one game's details (spot + players) so a shared game link can
// show a preview to a logged-out visitor before they log in. Same public shape
// as getLiveGames/getOpenGames — no session required, no private fields.
export async function getGameById(req, res) {
  try {
    // Guard first: findById with a malformed id string would throw a CastError
    // (→ 500). isValid lets us answer a clean 404 for a bad or unknown id.
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "No game with that id." });
    }

    const session = await GameSession.findById(req.params.id).populate("spot");
    if (!session) {
      return res.status(404).json({ message: "No game with that id." });
    }

    // Load the game's players, same approach as the list endpoints above.
    const allParticipants = await GameParticipation.find({
      gameSession: session._id,
    }).populate("user", "firstName lastName elo");

    res.status(200).json({
      id: session._id,
      scheduledAt: session.scheduledAt,
      status: session.status,
      gameType: session.gameType,
      minElo: session.minElo,
      maxElo: session.maxElo,
      proOnly: session.proOnly,
      spot: session.spot,
      players: allParticipants
        .filter((p) => p.user) // skip players whose user was deleted
        .map((p) => ({
          id: p.user._id,
          firstName: p.user.firstName,
          lastName: p.user.lastName,
          elo: p.user.elo,
          isHost: p.isHost,
          bringsSet: p.bringsSet,
        })),
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to load game" });
  }
}

// GET /api/games/live
// PUBLIC (no auth): returns the open, upcoming games whose spot is near Munich.
// Used by the public landing page to show real games to visitors who aren't
// logged in yet. Same response shape as getOpenGames so the frontend can reuse
// its card-shaping logic.
export async function getLiveGames(req, res) {
  try {
    // 0. The search center comes from optional ?lat=&lng= query params (the
    //    landing page sends the visitor's location). Number('') is NaN and
    //    Number.isFinite(NaN) is false, so a missing or garbage param falls back
    //    to Munich and the endpoint still works with no params at all.
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const center =
      Number.isFinite(lat) && Number.isFinite(lng)
        ? { latitude: lat, longitude: lng }
        : MUNICH_CENTER;

    // 1. Load every open game whose start time is now or later. $gte means ">=",
    //    so past games drop out. The $or keeps Casual games (open to anyone) plus
    //    Elo games whose minElo–maxElo band contains a new user's 1000 ELO
    //    ($lte = "<=", $gte = ">="). Pull in each game's spot and sort soonest-first.
    const sessions = await GameSession.find({
      status: "Open",
      scheduledAt: { $gte: new Date() },
      $or: [
        { gameType: "Casual" },
        {
          gameType: "Elo",
          minElo: { $lte: STARTING_ELO },
          maxElo: { $gte: STARTING_ELO },
        },
      ],
    })
      .populate("spot")
      .sort({ scheduledAt: 1 });

    // 2. Keep only games whose spot is within RADIUS_KM of the search center. We
    //    guard with `s.spot` in case a spot was deleted (populate gives null then).
    const nearby = sessions.filter(
      (s) => s.spot && distanceInKm(center, s.spot) <= RADIUS_KM,
    );

    // 3. For each remaining game, also load its players (same approach as getOpenGames).
    const games = await Promise.all(
      nearby.map(async (session) => {
        const allParticipants = await GameParticipation.find({
          gameSession: session._id,
        }).populate("user", "firstName lastName elo");

        return {
          id: session._id,
          scheduledAt: session.scheduledAt,
          status: session.status,
          gameType: session.gameType,
          minElo: session.minElo,
          maxElo: session.maxElo,
          spot: session.spot,
          players: allParticipants
            .filter((p) => p.user) // skip players whose user was deleted
            .map((p) => ({
              id: p.user._id,
              firstName: p.user.firstName,
              lastName: p.user.lastName,
              elo: p.user.elo,
              isHost: p.isHost,
              bringsSet: p.bringsSet,
            })),
        };
      }),
    );

    res.status(200).json(games);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to load games" });
  }
}
