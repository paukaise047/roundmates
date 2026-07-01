import mongoose from 'mongoose';

// A GameSession is one hosted game: when it happens, where, and who may join.
const gameSessionSchema = new mongoose.Schema({
  // When the game is scheduled to be played.
  scheduledAt: { type: Date, required: true },

  // Lifecycle of the game. "Open" = still looking for players,
  // "Full" = all slots taken (or the host is still entering results as a draft),
  // "InReview" = the host submitted results and the review window is open,
  // "Finished" = every round is settled. "NoResultsSubmitted" = host missed the
  // results deadline.
  status: {
    type: String,
    enum: ['Open', 'Full', 'InReview', 'Finished', 'NoResultsSubmitted'],
    default: 'Open',
  },

  // ELO range allowed to join. Used for the "ELO 950–1250" badge in the UI.
  // Only required for ranked "Elo" games. For "Casual" games these may be
  // left out (null), since a casual game has no ELO restriction.
  minElo: {
    type: Number,
    required: function () {
      return this.gameType === 'Elo';
    },
  },
  maxElo: {
    type: Number,
    required: function () {
      return this.gameType === 'Elo';
    },
  },

  // Only Pro-subscription users may join when true.
  proOnly: { type: Boolean, default: false },

  gameType: {
    type: String,
    enum: ['Casual', 'Elo'],
    required: true,
  },

  // The place this game is played at. ref points to the Spot model.
  spot: { type: mongoose.Schema.Types.ObjectId, ref: 'Spot', required: true },

  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model('GameSession', gameSessionSchema);
