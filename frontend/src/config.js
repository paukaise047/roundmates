// Central app config. Course rule (CLAUDE.md §8): no .env, everything is
// committed here as plain hardcoded values.
//
// Empty string = call the backend with relative paths (e.g. "/api/games/mine").
// In dev, Vite's proxy (see vite.config.js) forwards "/api" to localhost:8080,
// which avoids CORS. The backend itself lives on :8080.
export const API_BASE_URL = "";

//Public Mapbox token
export const MAPBOX_TOKEN =
  "<YOUR_MAPBOX_TOKEN>";

export const BACKEND_URL = "http://localhost:8080/api";

export const STRIPE_PRICE_MONTHLY = "price_1TlOWAPqXaW7K21hKiDpCoWF";
export const STRIPE_PRICE_YEARLY = "price_1TlOWBPqXaW7K21hul0w1ZMF";
