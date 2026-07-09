import mongoose from 'mongoose';

// A RoundResponse is one non-host player's response to a round the host
// entered. isConfirmed: true means they agree with the host's result.
// isConfirmed: false means they DISPUTE it — in that case they also propose the
// score they think is correct (proposedScoreTeamA/B) and may add a comment to
// justify it. The proposal fields stay empty for a plain confirmation.
const roundResponseSchema = new mongoose.Schema(
  {
    // Which round this response is for.
    round: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Round',
      required: true,
    },

    // Which non-host player responded.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // true = confirms the host's result, false = disputes it.
    isConfirmed: {
      type: Boolean,
      required: true,
    },

    // The player's suggested score, only set when disputing.
    proposedScoreTeamA: {
      type: Number,
    },
    proposedScoreTeamB: {
      type: Number,
    },

    // Optional written justification for a dispute.
    comment: {
      type: String,
    },

    // When the player responded.
    respondedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// One response per (round, user). confirmRound already upserts on this key; this
// index guarantees no duplicate even if two auto-confirm passes overlap.
roundResponseSchema.index({ round: 1, user: 1 }, { unique: true });

export default mongoose.model('RoundResponse', roundResponseSchema);
