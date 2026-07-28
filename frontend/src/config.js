// Central app config. Course rule (CLAUDE.md §8): no .env, everything is
// committed here as plain hardcoded values.

//Public Mapbox token
export const MAPBOX_TOKEN =
  "<YOUR_MAPBOX_TOKEN>";

// Absolute base URL for every backend API call (already includes "/api").
// All fetches use this, so requests go straight to the backend on :8080.
export const BACKEND_URL = "http://localhost:8080/api";

// DEMO ONLY: shows a "DEMO" button on in-review games that skips the review-
// window wait, so we can walk the enter-results flow live in the presentation.
export const DEMO_MODE = true;
