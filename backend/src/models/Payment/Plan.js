import mongoose from "mongoose";

const planSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: 1,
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
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    priceId: {
      type: String,
    },
    currency: {
      type: String,
      default: "EUR",
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

export default mongoose.model("Plan", planSchema);
