// A "pending action" remembers what a logged-out visitor wanted to do on the
// Landing page (join a specific game, or host one) so we can resume it after
// they log in or sign up.
//
// We keep it in sessionStorage (not React state or router state) because the
// intent has to survive a whole journey: switching between the Login and
// Sign-up pages, and the external Stripe round-trip during signup. Both of
// those drop in-memory state. sessionStorage also clears itself when the tab
// closes, so a forgotten action never lingers across visits.

// One key, defined here so both the writer (LiveGames) and the reader
// (DiscoverPage) always agree on the name.
const KEY = "pendingAction";

// Save what the user wants to do. action is a plain object, e.g.
// { type: "join", gameId } or { type: "host" }. We JSON.stringify it because
// sessionStorage can only hold strings.
export function setPendingAction(action) {
  sessionStorage.setItem(KEY, JSON.stringify(action));
}

// Read the saved action AND remove it, so it only ever fires once. Returns the
// parsed object, or null if there was nothing saved (or it was somehow broken).
export function takePendingAction() {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  // Remove it first so a bad value can't get stuck and re-read forever.
  sessionStorage.removeItem(KEY);
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Forget any saved action without acting on it. The Landing page calls this on
// mount: arriving here fresh means there is no in-flight "join"/"host" intent,
// so a generic entry afterwards (Get started, Log in) never resumes an old
// game popup on Discover.
export function clearPendingAction() {
  sessionStorage.removeItem(KEY);
}
