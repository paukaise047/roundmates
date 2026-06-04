import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
    },
    lastName: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
    },
    phoneNr: {
      type: String,
    },
    profilePictureUrl: {
      type: String,
    },
    street: {
      type: String,
    },
    postalcode: {
      type: String,
    },
    city: {
      type: String,
    },
    country: {
      type: String,
    },
    elo: {
      type: Number,
      default: 1000,
    },
    peakElo: {
      type: Number,
      default: 1000,
    },
    isPro: {
      type: Boolean,
      default: false,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    stripeCustomerId: {
      type: String,
    },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
