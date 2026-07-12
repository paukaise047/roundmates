import Stripe from "stripe";

// Central app configuration. Committed on purpose (CLAUDE.md §8: no .env).
export const MONGODB_URI =
  "mongodb+srv://<DB_USER>:<DB_PASSWORD>@<CLUSTER>.mongodb.net/roundmates";
export const PORT = 8080;

// DEMO ONLY: enables a "DEMO" button that skips the review-window wait so we can
// walk the enter-results flow live without waiting for a timer.
export const DEMO_MODE = true;

export const JWT_SECRET =
  "<YOUR_JWT_SECRET>";
export const TOKEN_EXPIRES_IN = 60 * 60 * 24 * 7;

export const GMAIL_USER = "<YOUR_GMAIL_ADDRESS>";
export const GMAIL_APP_PASSWORD = "<YOUR_GMAIL_APP_PASSWORD>";
export const FRONTEND_URL = "http://localhost:5173";

// Whitelist of the price IDs the user is allowed to subscribe to.
// The frontend sends a plan name ("monthly" / "yearly")
export const PREMIUM_PRICE_IDS = {
  monthly: "price_1TlOWAPqXaW7K21hKiDpCoWF",
  yearly: "price_1TlOWBPqXaW7K21hul0w1ZMF",
};

export const stripe = new Stripe(
  "<YOUR_STRIPE_SECRET_KEY>",
);

// This MUST be the signing secret that `stripe listen` derives for the Stripe key above.
// Regenerate with: stripe listen --api-key <the sk_test_ key above> --print-secret
export const STRIPE_WEBHOOK_SECRET =
  "<YOUR_STRIPE_WEBHOOK_SECRET>";
