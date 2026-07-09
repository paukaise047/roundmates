import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email"],
    },
    password: {
      type: String,
      required: true,
    },
    phoneNr: {
      type: String,
      trim: true,
    },
    profilePicture: {
      data: Buffer,
      contentType: String,
    },
    street: {
      type: String,
      trim: true,
    },
    postalcode: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
    },
    country: {
      type: String,
      trim: true,
    },
    elo: {
      type: Number,
      default: 1000,
    },
    peakElo: {
      type: Number,
      default: 1000,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    resetPasswordToken: {
      type: String,
    },
    resetPasswordTokenExpires: {
      type: Date,
    },
    verifyEmailToken: {
      type: String,
    },
    verifyEmailTokenExpires: {
      type: Date,
    },
    stripeCustomerId: {
      type: String,
    },
    isPremium: {
      type: Boolean,
      default: false,
    },
    cancelAtPeriodEnd: {
      type: Boolean,
      default: false,
    },
    currentPeriodEnd: {
      type: Date,
    },
    stripeSubscriptionId: {
      type: String,
    },
    // Counts games this user hosted that ended with no result submitted
    // (see markNoResultsGames in gameProgress.js). Reset to 0 once it
    // triggers a hostBannedUntil suspension.
    noResultsSubmittedCount: {
      type: Number,
      default: 0,
    },
    // While set to a future date, this user cannot host new games
    // (see getHostEligibility in services/hostLimit.js).
    hostBannedUntil: {
      type: Date,
    },
  },
  { timestamps: true },
);

export default mongoose.model("User", userSchema);
