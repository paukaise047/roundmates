import mongoose from 'mongoose';

// An EloHistory entry records one player's ELO change for one confirmed ranked
// round. We store the value before and after, plus the exact delta, so the
// profile chart can show the player's ELO progression and trace each change
// back to the round that caused it. Only "Elo" games create these entries —
// "Casual" games never do.
const eloHistorySchema = new mongoose.Schema(
  {
    // The player whose ELO changed.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // The round that caused this change.
    round: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Round',
      required: true,
    },

    // The player's ELO before this round.
    previousElo: {
      type: Number,
      required: true,
    },

    // The player's ELO after this round.
    newElo: {
      type: Number,
      required: true,
    },

    // The delta for this round (newElo - previousElo). Positive for a win,
    // negative for a loss.
    eloChange: {
      type: Number,
      required: true,
    },
  },
  // timestamps gives us createdAt, which we use to order the progression chart.
  { timestamps: true }
);

// Compound index keyed by user first, then createdAt: it groups each user's
// entries together and keeps them time-sorted, so "this user's entries since
// date X" (the leaderboard's monthly-change aggregation and the profile
// progression chart) resolves without a full collection scan or a separate sort.
eloHistorySchema.index({ user: 1, createdAt: 1 });

export default mongoose.model('EloHistory', eloHistorySchema);
