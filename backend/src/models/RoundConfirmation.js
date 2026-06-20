import mongoose from 'mongoose';

// A RoundConfirmation is one non-host player's response to a round the host
// entered. The host's own entry counts as confirmed, so only the other players
// create these. A round becomes "Confirmed" once all non-hosts confirm it.
const roundConfirmationSchema = new mongoose.Schema(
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

    // The player's response. true means they confirm the host's result,
    // false means they dispute it. (The round's own "Pending" starting state
    // lives on the Round, not here.)
    isConfirmed: {
      type: Boolean,
      required: true,
    },

    // When the player responded.
    respondedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.model('RoundConfirmation', roundConfirmationSchema);
