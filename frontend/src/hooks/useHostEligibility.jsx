import { useCallback, useEffect, useState } from "react";
import { BACKEND_URL } from "../config";

// Asks the backend whether the logged-in user is still allowed to host a game
// this month. Free users can host a limited number per month; premium users are
// unlimited. The pages use this to gate the "+ Host a game" button.
//
// Returns { eligibility, loading, refetch }:
//   eligibility — the response object, or null until it loads (or if it failed):
//                 { isPremium, canHost, limit, hostedThisMonth, remaining, reason, hostBannedUntil }.
//                 For premium users hostedThisMonth/remaining come back as null.
//                 reason/hostBannedUntil are only present when canHost is false
//                 because of a hosting-abuse suspension (applies to premium too).
//   loading     — true while the first request is in flight.
//   refetch     — re-runs the request; call it after hosting so the count updates.
export function useHostEligibility() {
  const [eligibility, setEligibility] = useState(null);
  const [loading, setLoading] = useState(true);
  // A counter we bump to re-run the fetch effect below — the same "refreshKey"
  // idiom DiscoverPage uses. `refetch` (returned to the caller) just increments
  // it, which makes the effect run again.
  const [reloadKey, setReloadKey] = useState(0);
  const refetch = useCallback(() => setReloadKey((key) => key + 1), []);

  // Load on first render and again whenever `reloadKey` changes (i.e. on
  // refetch). The fetch lives inside the effect so its setState calls happen
  // after `await`, never synchronously while the effect runs.
  useEffect(() => {
    // `active` guards against setting state after the component unmounted (or a
    // newer fetch started): the cleanup below flips it to false.
    let active = true;
    async function load() {
      try {
        const res = await fetch(`${BACKEND_URL}/games/host-eligibility`, {
          credentials: "include", // send the session cookie so the backend knows who is asking
        });
        if (!res.ok) {
          throw new Error("Request failed");
        }
        const data = await res.json();
        if (active) setEligibility(data);
      } catch {
        // On any error leave eligibility as null; the pages treat null as
        // "unknown" and simply don't show the limit line.
        if (active) setEligibility(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return { eligibility, loading, refetch };
}
