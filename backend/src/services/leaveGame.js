import mongoose from "mongoose";
import GameParticipation from "../models/GameParticipation.js";
import GameSession from "../models/GameSession.js";
import Spot from "../models/Spot.js";
import User from "../models/User.js";

import { sendDropoutNotification } from "./emailService.js";

export default async function leaveGameById(gameId, userId) {
  // 404 if the id isn't a valid ObjectId or no game has it. We check the id shape
  // first because GameSession.findById(<garbage>) would otherwise throw a CastError
  // and end up as a 500 (same reasoning as joinGame).
  if (!mongoose.Types.ObjectId.isValid(gameId)) {
    const err = new Error("Game not found.");
    err.status = 404;
    throw err;
  }
  const session = await GameSession.findById(gameId);
  if (!session) {
    const err = new Error("Game not found.");
    err.status = 404;
    throw err;
  }

  // 400 if the user isn't in this game. findOne returns null when there is no
  // match. This is the mirror of joinGame's "already in" check and covers the host.
  const mine = await GameParticipation.findOne({
    gameSession: gameId,
    user: userId,
  });
  if (!mine) {
    const err = new Error("User is not in the Game.");
    err.status = 400;
    throw err;
  }

  // 400 if the game has already been played. Leaving a finished game would destroy
  // its history (results, ELO), so we block it. This also guarantees the teardown
  // below never has any rounds to orphan.
  if (session.status === "Finished") {
    const err = new Error(
      "The game is already finished and can therefore not be deleted.",
    );
    err.status = 400;
    throw err;
  }

  // Count BEFORE deleting. gameParticipations.length === 1 means the caller is the only player left.
  const gameParticipations = await GameParticipation.find({
    gameSession: gameId,
  });

  if (gameParticipations.length === 1) {
    // Last player leaves: tear the whole game down. We delete children before the
    // parent (participation -> session -> spot). Deleting the Spot is safe because
    // createGame makes a fresh Spot per game and only the GameSession references it.
    // No DB transaction (same stance as createGame); deleteMany is defensive insurance.
    await GameParticipation.deleteMany({ gameSession: gameId });
    await GameSession.findByIdAndDelete(gameId);
    await Spot.findByIdAndDelete(session.spot);
  } else {
    // Others remain. If the leaver is the host, hand the host role to the player who
    // joined earliest among the rest. $ne excludes the leaver; sort joinedAt ascending
    // picks the longest-standing player, and _id is a stable tie-break if two joinedAt
    // timestamps are equal. We promote before deleting so the game always has a host.
    if (mine.isHost) {
      const nextHost = await GameParticipation.findOne({
        gameSession: gameId,
        user: { $ne: userId },
      }).sort({ joinedAt: 1, _id: 1 });
      if (nextHost) {
        await GameParticipation.findByIdAndUpdate(nextHost._id, {
          isHost: true,
        });
      }
    }

    const remainingPlayers = gameParticipations.filter(
      (p) => p.user.toString() !== userId,
    );
    const dropoutUser =
      await User.findById(userId).select("firstName lastName");
    const recipientIds = remainingPlayers.map((p) => p.user);
    const recipients = await User.find({ _id: { $in: recipientIds } }).select(
      "firstName email",
    );
    sendDropoutNotification(
      session,
      dropoutUser,
      recipients,
      mine.bringsSet,
    ).catch(() => {});
    await GameParticipation.deleteOne({ _id: mine._id });

    // A slot just opened. If the game was Full, make it joinable again. We only touch
    // "Full" so an already-"Open" game is left as-is (and "Finished" was blocked above).
    if (session.status === "Full") {
      await GameSession.findByIdAndUpdate(gameId, { status: "Open" });
    }
  }
}
