import mongoose from "mongoose";

// A Round is one game within a GameSession.
const roundSchema = new mongoose.Schema(
  {
    gameSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GameSession",
      required: true,
    },

    roundNumber: {
      type: Number,
      required: true,
    },

    // Final score of each side. Not required, because a draft round may be saved before the scores are filled in.
    scoreTeamA: {
      type: Number,
    },
    scoreTeamB: {
      type: Number,
    },

    teams: [{ type: mongoose.Schema.Types.ObjectId, ref: "Team" }],

    // Where the round is in its lifeciycle
    phase: {
      type: String,
      enum: [
        "Draft",
        "Review",
        "Disputed",
        "Recheck",
        "Confirmed",
        "Unresolved",
      ],
      default: "Draft",
    },

    // When the result became confirmed. Stays empty until the phase is Confirmed.
    confirmedAt: {
      type: Date,
    },

    // Only set on a Recheck round: whether the host actually changed the score
    wasCorrected: {
      type: Boolean,
    },
  },
  { timestamps: true },
);

export default mongoose.model("Round", roundSchema);
