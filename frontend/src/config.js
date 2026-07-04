// Central app config. Course rule (CLAUDE.md §8): no .env, everything is
// committed here as plain hardcoded values.

//Public Mapbox token
export const MAPBOX_TOKEN =
  "<YOUR_MAPBOX_TOKEN>";

// Absolute base URL for every backend API call (already includes "/api").
// All fetches use this, so requests go straight to the backend on :8080.
export const BACKEND_URL = "http://localhost:8080/api";

export const STRIPE_PRICE_MONTHLY = "price_1TlOWAPqXaW7K21hKiDpCoWF";
export const STRIPE_PRICE_YEARLY = "price_1TlOWBPqXaW7K21hul0w1ZMF";
