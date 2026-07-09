import mongoose from "mongoose";

// A Round is one game within a GameSession. It holds the score, which two
// teams played, and whether the result has been confirmed by the players.
const roundSchema = new mongoose.Schema(
  {
    // Which game session this round belongs to.
    gameSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GameSession",
      required: true,
    },

    // The round's order within the session (round 1, 2, 3, …).
    roundNumber: {
      type: Number,
      required: true,
    },

    // Final score of each side. Not required, because a draft round may be
    // saved before the scores are filled in. The controller checks the scores
    // exist when the host finalizes the round ("Enter results").
    scoreTeamA: {
      type: Number,
    },
    scoreTeamB: {
      type: Number,
    },

    // The two teams that played this round (side A and side B).
    teams: [{ type: mongoose.Schema.Types.ObjectId, ref: "Team" }],

    // The round's single source of truth for where it is in its lifecycle.
    //   Draft      — host is still entering results; nobody else can respond.
    //   Review     — host submitted; first review window is open for disputes.
    //   Disputed   — someone disputed; waiting for the host to correct it.
    //   Recheck    — host corrected once; final review window is open.
    //   Confirmed  — settled and accepted; this round counts towards ELO.
    //   Unresolved — settled but still contested (disputed again, or the host
    //                missed the correction deadline); it does NOT count for ELO.
    // "terminal" = Confirmed or Unresolved.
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
    // when correcting the Disputed round it replaced, or resubmitted it as-is.
    wasCorrected: {
      type: Boolean,
    },
  },
  { timestamps: true },
);

export default mongoose.model("Round", roundSchema);
