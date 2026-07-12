import mongoose from "mongoose";

// A Report is one player flagging another player's behavior in a specific
// game (e.g. suspected cheating). There is no automated handling,the admin
// team looks at these manually, so this model just needs to capture enough
// context for that review.
const reportSchema = new mongoose.Schema(
  {
    reportedUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    gameSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GameSession",
      required: true,
    },

    category: {
      type: String,
      enum: ["FalseResult", "UnsportsmanlikeBehavior", "Harassment", "Other"],
      required: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: ["Open", "Resolved"],
      default: "Open",
    },
  },
  { timestamps: true },
);

export default mongoose.model("Report", reportSchema);
