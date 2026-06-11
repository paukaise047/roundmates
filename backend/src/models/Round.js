import mongoose from 'mongoose';

// A Round is one game within a GameSession. It holds the score, which two
// teams played, and whether the result has been confirmed by the players.
const roundSchema = new mongoose.Schema(
  {
    // Which game session this round belongs to.
    gameSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GameSession',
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
    teams: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
    ],

    // Result state. Matches the RoundStatus enum. "Pending" until the players
    // confirm the same score; "Disputed" if they disagree.
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Disputed'],
      default: 'Pending',
    },

    // True while the host is still entering results ("Save draft"). Set to
    // false on "Enter results". Other players can only confirm once it is false.
    isDraft: {
      type: Boolean,
      default: true,
    },

    // When the result became confirmed. Stays empty while still pending.
    confirmedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Round', roundSchema);
