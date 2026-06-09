// Central app config. Course rule (CLAUDE.md §8): no .env, everything is
// committed here as plain hardcoded values.
//
// Empty string = call the backend with relative paths (e.g. "/api/games/mine").
// In dev, Vite's proxy (see vite.config.js) forwards "/api" to localhost:8080,
// which avoids CORS. The backend itself lives on :8080.
export const API_BASE_URL = ''

// Temporary: which player is "you". Until login is wired up we hardcode the
// logged-in user's id so the Games page can highlight "You · ELO …" and tell
// teammates apart from opponents. Replace this once auth provides the user.
export const CURRENT_USER_ID = '6a26bf11cace454de492f189'
