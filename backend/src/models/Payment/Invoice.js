import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema(
  {
    subscription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subscription",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "EUR",
    },
    periodStart: {
      type: Date,
      required: true,
    },
    periodEnd: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ["paid", "failed", "refunded", "pending"],
      required: true,
    },
    provider: {
      type: String,
      default: "Stripe",
    },
    providerRef: {
      type: String,
    },
  },
  { timestamps: true },
);

export default mongoose.model("Invoice", invoiceSchema);
