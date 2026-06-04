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

export default mongoose.model('GameParticipation', gameParticipationSchema);
