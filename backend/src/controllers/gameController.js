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

// Spot is used directly in createGame (Spot.create) and is also referenced by
// name inside .populate() below. Importing it registers the model with Mongoose,
// otherwise populate throws "Schema hasn't been registered for model ...".
import Spot from "../models/Spot.js";

// Center of Munich. We only show landing-page games whose spot is close to here.
const MUNICH_CENTER = { latitude: 48.137, longitude: 11.575 };
// How far (in km) a spot may be from the center to still count as "in Munich".
const RADIUS_KM = 30;
// Every new account starts at 1000 ELO (see the User model's `elo` default). The
// landing page is for visitors who aren't logged in yet, so we only show games a
// brand-new 1000-ELO user could actually join — no dead-end "join then can't" flow.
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
// Returns every game the current user takes part in, including the
// spot and the full list of players, so the frontend can render the page.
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

          // For Elo games: sum the user's ELO changes across all rounds of this
          // game, and also remember each round's own change so we can attach it
          // to that round below. For Casual games: eloChange stays null (no ELO
          // is affected) and the per-round map stays empty.
          // We reuse the rounds array loaded above — no second DB query needed.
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
            // Per-user flag: did THIS player already report, as opposed to
            // missingRoundReported above which is true once ANYONE has.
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
            // The game's rounds with score and both teams. Shaped like the
            // GET /api/games/:gameId/rounds endpoint so the frontend sees the
            // same fields. .find(...side === 'A') picks the side-A team; the ?.
            // guards a round that has no team yet (e.g. a draft).
            rounds: rounds.map((round) => ({
              id: round._id,
              roundNumber: round.roundNumber,
              scoreTeamA: round.scoreTeamA,
              scoreTeamB: round.scoreTeamB,
              phase: round.phase,
              // This user's ELO change for this one round. null for Casual
              // games and for rounds with no history yet (e.g. drafts or
              // rounds not confirmed). ?? null turns a missing Map lookup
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
// to join; games they host or already joined show on the "My Games" page instead.
export async function getOpenGames(req, res) {
  try {
    // 1. Find the ids of the sessions the user already takes part in, so we can
    //    leave them out. .distinct('gameSession') returns just an array of those
    //    ids (not full participation documents).
    const myGameIds = await GameParticipation.find({
      user: req.userId,
    }).distinct("gameSession");

    // 2. Look up the user's own ELO. We only show Elo games whose band the user
    //    fits into, so we need their rating to compare against.
    const me = await User.findById(req.userId).select("elo");
    const myElo = me.elo;

    // 3. Load all open, upcoming games the user is not in. $gte: new Date() keeps
    //    only games whose start time is now or later (past games drop out). $nin
    //    means "_id not in this list". The $or keeps Casual games (open to anyone)
    //    plus Elo games whose minElo–maxElo band contains the user's ELO ($lte =
    //    "<=", $gte = ">="). Sort soonest-first, and pull in each game's spot.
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
    // isNaN(date.getTime()) is the standard way to test for an invalid Date.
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
    // The rule lives in the hostLimit service so this guard and the
    // /host-eligibility endpoint stay in sync. Premium users always pass,
    // unless they're under a hostBanned suspension (reason === "hostBanned"),
    // which applies regardless of isPremium.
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
    // A Pro-only game is a Premium feature. The UI already hides it for free
    // users, but we must enforce it here too so the rule can't be bypassed by
    // calling the API directly. We reuse eligibility.isPremium from the check
    // above, so this costs no extra query.
    if (proOnly === true && !eligibility.isPremium) {
      return res.status(403).json({
        message:
          "Only Premium members can create Pro-only games. Upgrade to Premium to use this option.",
      });
    }

    // --- ELO band (only for Elo games) ---
    // Casual games have no ELO restriction, so minElo/maxElo stay undefined and
    // Mongoose simply omits them. For Elo games we centre a ±100 band on the
    // host's current ELO, e.g. a 1000-ELO host creates a 900–1100 game.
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
    // so each must exist before the next is created. We don't use a DB transaction:
    // real transactions need a MongoDB replica set and add complexity we don't need.
    // If a later step failed it could leave an orphaned Spot/GameSession behind, but
    // that risk is tiny for our app.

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
// "Host a game" button can be blocked before the user tries. Same rule as the
// guard in createGame (both call the hostLimit service).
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
//
// Expected request body:
//   bringsSet          boolean — is this player bringing a set
//   sharesPhoneNumber  boolean — may the other players see this player's phone number
export async function joinGame(req, res) {
  try {
    const gameId = req.params.id;
    const { bringsSet, sharesPhoneNumber } = req.body;

    // 404 if the id isn't a valid ObjectId or no game has it. We check the id
    // shape first because GameSession.findById(<garbage>) would otherwise throw a
    // CastError and end up as a 500. isValid is a Mongoose helper for exactly this.
    if (!mongoose.Types.ObjectId.isValid(gameId)) {
      return res.status(404).json({ message: "Game not found." });
    }
    const session = await GameSession.findById(gameId);
    if (!session) {
      return res.status(404).json({ message: "Game not found." });
    }

    // 400 if the game is no longer open for joining. Only "Open" games are
    // still looking for players; "Full", "InReview", "Finished" and
    // "NoResultsSubmitted" games have all moved past the join phase.
    if (session.status !== "Open") {
      return res
        .status(400)
        .json({ message: "This game is no longer open to join." });
    }

    // 400 if the game's start time has already passed. new Date() is "now", and
    // comparing two Date objects with < compares their underlying timestamps, so
    // this is true only when the scheduled start is in the past.
    if (session.scheduledAt < new Date()) {
      return res.status(400).json({
        message: "This game has already started and can no longer be joined.",
      });
    }

    // 400 if the user is already in this game. findOne returns null when there is
    // no match. This also covers the host, who already has a participation row.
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

    // Elo games are limited to a band (set when the game was created). A user
    // whose Elo falls outside it can't join — block it here and tell them which
    // way they missed, so they can browse a fitting game or host their own.
    // Casual games have no band, so this only applies to Elo games.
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

    // A game needs at least one set to be playable. If this join fills the game
    // (this is the 4th and last player) and this player isn't bringing a set, we
    // check whether anyone already in the game brings one. findOne returns the
    // first matching participation or null, so !someoneBringsSet means "nobody in
    // the game has a set yet" — in that case the last player must bring one.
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

    // Add the player. Booleans are coerced with === true so a missing flag becomes
    // false (same approach as createGame). A joining player is never the host.
    // The count above and this create are two separate steps, so two people joining
    // at the same moment could both pass the count check and both insert. We handle
    // that right after (insert-then-verify), and the unique {gameSession,user} index
    // stops the SAME user being inserted twice (e.g. a double-clicked "Join").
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

    // Verify capacity AFTER inserting. If a concurrent join pushed us over 4, the
    // extra player(s) back themselves out. Every request sorts the roster the same
    // way (joinedAt, then _id as a stable tie-break — same order leaveGame uses to
    // pick a new host), so all requests agree on who the first four are. A request
    // that finds its own row is NOT among those four deletes its own row and reports
    // the game as full; the first four stay. This needs no lock and no counter.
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

    // If the game now has its 4 players, it is full. countAfter >= 4 also covers the
    // race case where we saw 5 but stayed in the first four: the roster settles at 4.
    // findByIdAndUpdate to "Full" is idempotent, so it's safe if two survivors run it.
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

// GET /api/games/live
// PUBLIC (no auth): returns the open, upcoming games whose spot is near Munich.
// Used by the public landing page to show real games to visitors who aren't
// logged in yet. Same response shape as getOpenGames so the frontend can reuse
// its card-shaping logic.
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
