import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Plan",
      required: true,
    },
    tier: {
      type: String,
      enum: ["Free", "Premium"],
      required: true,
    },
    billingCycle: {
      type: String,
      enum: ["None", "Monthly", "Yearly"],
      required: true,
    },
    pricePaid: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "EUR",
    },
    status: {
      type: String,
      enum: ["active", "expired", "past_due"],
      default: "active",
      index: true,
    },
    currentPeriodStart: {
      type: Date,
      required: true,
    },
    currentPeriodEnd: {
      type: Date,
      required: true,
    },
    cancelAtPeriodEnd: {
      type: Boolean,
      default: false,
    },
    cancelledAt: {
      type: Date,
    },
  },
  { timestamps: true },
);

subscriptionSchema.index(
  { user: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["active", "past_due"] },
    },
    name: "one_live_subscription_per_user",
  },
);

export default mongoose.model("Subscription", subscriptionSchema);
