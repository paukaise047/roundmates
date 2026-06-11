import mongoose from 'mongoose';

// A ResultSubmission is one player's reported score for a round.
// Each of the 4 players submits their own. When all submissions agree,
// the round can be confirmed. "isDraft" marks a saved-but-not-final entry.
const resultSubmissionSchema = new mongoose.Schema(
  {
    // Which round this submission is for.
    round: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Round',
      required: true,
    },

    // Which player submitted it.
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // The score this player reported for each side.
    scoreTeamA: {
      type: Number,
      required: true,
    },
    scoreTeamB: {
      type: Number,
      required: true,
    },

    // True while the player only saved a draft, false once they submit it.
    isDraft: {
      type: Boolean,
      default: false,
    },

    // When the player submitted this result.
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.model('ResultSubmission', resultSubmissionSchema);
