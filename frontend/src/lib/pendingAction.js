// A "pending action" remembers what a logged-out visitor wanted to do on the
// Landing page (join a specific game, or host one) so we can resume it after
// they log in or sign up.
//
// We keep it in localStorage (not React state, router state, or sessionStorage)
// because the intent has to survive a whole journey: switching between the Login
// and Sign-up pages, the external Stripe round-trip during signup, and the email
// verification link. That link opens a NEW browser tab, and sessionStorage is
// scoped to a single tab, so the intent would be lost there. localStorage is
// shared across all tabs of the same origin, so it survives the new tab.
//
// Trade-off: localStorage does not clear itself when the tab closes. That is
// fine here because the intent is single-use (takePendingAction removes it on
// read) and the Landing page calls clearPendingAction() on mount, so a stale
// action can't linger into a later visit.

// One key, defined here so both the writer (LiveGames) and the reader
// (DiscoverPage) always agree on the name.
const KEY = "pendingAction";

// Save what the user wants to do. action is a plain object, e.g.
// { type: "join", gameId } or { type: "host" }. We JSON.stringify it because
// localStorage can only hold strings.
export function setPendingAction(action) {
  localStorage.setItem(KEY, JSON.stringify(action));
}

// Read the saved action AND remove it, so it only ever fires once. Returns the
// parsed object, or null if there was nothing saved (or it was somehow broken).
export function takePendingAction() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  // Remove it first so a bad value can't get stuck and re-read forever.
  localStorage.removeItem(KEY);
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
  localStorage.removeItem(KEY);
}
