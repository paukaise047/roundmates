import mongoose from 'mongoose';

// A Team is one side of a round: two players who play together.
// "side" says whether they are team A or team B in that round.
const teamSchema = new mongoose.Schema(
  {
    // Which side of the round this team is. Matches the TeamSide enum (A or B).
    side: {
      type: String,
      enum: ['A', 'B'],
      required: true,
    },

    // The two players on this team. Each entry references a User.
    // The validator caps the array at 2, so a team can never have more.
    players: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: {
        validator: (players) => players.length <= 2,
        message: 'A team can have at most 2 players',
      },
    },
  },
  { timestamps: true }
);

export default mongoose.model('Team', teamSchema);

