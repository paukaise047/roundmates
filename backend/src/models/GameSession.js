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

  // The user who created (hosts) this game. This is the immutable source of
  // truth for the free monthly host limit — unlike GameParticipation, it is
  // never deleted on leave-and-rehost and never reassigned on host promotion.
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  // Set to true when a non-host reports that a round is missing. Reset to false
  // when the host re-submits. Keeps the game from finishing until the host acts.
  // No default: the field simply doesn't exist in the DB until the first report,
  // same as missingRoundReportedAt below. Every read of it checks truthiness
  // (never === false), so a missing field behaves exactly like false.
  missingRoundReported: { type: Boolean },

  // The non-host's description of the missing round (e.g. "we played a 3rd round,
  // 21–15 Jonas & Tim vs Helen & Laura"). Shown to the host in the correction view.
  missingRoundComment: { type: String },

  // Which non-hosts already filed a missing-round report, so the "Report missing
  // round" button can hide per-user instead of for the whole game once anyone
  // reports (missingRoundReported above stays a single game-wide flag).
  missingRoundReportedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

  // When the missing-round report was filed. Used to enforce the host's deadline.
  missingRoundReportedAt: { type: Date },

  createdAt: { type: Date, default: Date.now },
});

// Supports the free-tier host-limit count in services/hostLimit.js, which filters
// GameSession by { createdBy, createdAt >= startOfMonth }. Without this index that
// count is a full collection scan on every host-eligibility request. Field order
// matters: the equality field (createdBy) comes first, then the range field
// (createdAt), so MongoDB can seek straight to this user's games for the month.
gameSessionSchema.index({ createdBy: 1, createdAt: 1 });

export default mongoose.model('GameSession', gameSessionSchema);
