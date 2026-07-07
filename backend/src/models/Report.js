import mongoose from 'mongoose';

// A Report is one player flagging another player's behavior in a specific
// game (e.g. suspected cheating). There is no automated handling — the admin
// team looks at these manually, so this model just needs to capture enough
// context for that review.
const reportSchema = new mongoose.Schema(
  {
    // The player being reported.
    reportedUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // The player who filed the report.
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // Which game this report is about. Reports are always tied to a game both
    // players actually took part in (checked in the controller).
    gameSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GameSession',
      required: true,
    },

    category: {
      type: String,
      enum: ['FalseResult', 'UnsportsmanlikeBehavior', 'Harassment', 'Other'],
      required: true,
    },

    // The reporter's written explanation of what happened.
    description: {
      type: String,
      required: true,
      trim: true,
    },

    // Whether the admin team has looked into this yet. There's no admin UI
    // for it yet, so for now this is only ever changed by hand in the DB.
    status: {
      type: String,
      enum: ['Open', 'Resolved'],
      default: 'Open',
    },
  },
  { timestamps: true },
);

export default mongoose.model('Report', reportSchema);
