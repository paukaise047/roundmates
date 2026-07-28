import mongoose from "mongoose";

const roundResponseSchema = new mongoose.Schema(
  {
    round: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Round",
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    isConfirmed: {
      type: Boolean,
      required: true,
    },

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

    respondedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

// One response per (round, user). confirmRound already upserts on this key; this
// index guarantees no duplicate even if two auto-confirm passes overlap.
roundResponseSchema.index({ round: 1, user: 1 }, { unique: true });

export default mongoose.model("RoundResponse", roundResponseSchema);
