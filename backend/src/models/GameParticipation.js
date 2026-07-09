import mongoose from 'mongoose';

// A GameParticipation links one User to one GameSession.
// This is what "joining a game" creates. The host is simply the
// participation with isHost = true.
const gameParticipationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  // Which game they joined.
  gameSession: { type: mongoose.Schema.Types.ObjectId, ref: 'GameSession', required: true },

  // True for the player who hosted (created) the game.
  isHost: { type: Boolean, default: false },

  // Player flags shown in the UI ("Lea is bringing the set", share number).
  bringsSet: { type: Boolean, default: false },
  sharesPhoneNumber: { type: Boolean, default: false },

  joinedAt: { type: Date, default: Date.now },
});

// One participation per (game, user): a player can hold at most one seat in a game.
// Makes a double-clicked "Join" (or a concurrent double-submit) fail at the DB
// instead of creating a duplicate row. joinGame catches the resulting error.
gameParticipationSchema.index({ gameSession: 1, user: 1 }, { unique: true });

export default mongoose.model('GameParticipation', gameParticipationSchema);
