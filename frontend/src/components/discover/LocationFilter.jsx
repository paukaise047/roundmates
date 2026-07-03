import { useEffect, useState } from "react";
import { MapPin, LocateFixed } from "lucide-react";
import { searchAddresses, reverseGeocode } from "../../lib/geocode";
import { getCurrentLocation } from "../../lib/location";

// The address input shown inside the "Location" filter pill. It searches Munich
// places/postal codes with an autocomplete list and reports the chosen place up
// via onSelect. It only owns the search box + its suggestions — the page owns the
// actual location. onSelect gets a { name, display, latitude, longitude } object
// (the "Use my current location" button reports through the same callback, with
// just { name, latitude, longitude }). onReset is called when the user clicks
// "Reset", to clear the location entirely.
export default function LocationFilter({ onSelect, onReset }) {
  // The text typed into the box, and the suggestions shown under it.
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);

  // Whether we're waiting on the browser's location right now, and an error
  // message to show if that failed (e.g. the user blocked the permission
  // prompt). Both reset to "nothing" at the start of every attempt.
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);

  // Ask the browser for the user's real position (prompting for permission if
  // it hasn't been decided yet), then reverse-geocode it into a place name and
  // report it up through onSelect — same as picking a search suggestion.
  async function handleUseCurrentLocation() {
    setLocationError(null);
    setLocating(true);
    try {
      const { latitude, longitude } = await getCurrentLocation();
      const place = await reverseGeocode(longitude, latitude);
      if (place) {
        onSelect({ name: place.name, latitude, longitude });
      } else {
        setLocationError("Couldn't find an address for your location. Try searching instead.");
      }
    } catch (error) {
      // A GeolocationPositionError has a numeric .code; 1 means the browser's
      // permission prompt was denied (just now, or on an earlier visit).
      setLocationError(
        error.code === 1
          ? "Location access is blocked. Allow it in your browser settings and try again."
          : "Couldn't get your location. Try again or search instead."
      );
    } finally {
      setLocating(false);
    }
  }

  // Look up suggestions for what was typed, but wait 250ms after the last
  // keystroke (a "debounce") so we don't fire a request on every letter.
  // clearTimeout cancels the pending lookup when the user keeps typing, and the
  // cleanup runs it again before the next effect. We only search from 2 letters.
  useEffect(() => {
    const text = query.trim();
    const timeoutId = setTimeout(async () => {
      if (text.length < 2) {
        setSuggestions([]);
        return;
      }
      const results = await searchAddresses(text);
      setSuggestions(results);
    }, 250);
    return () => clearTimeout(timeoutId);
  }, [query]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">Your location</p>
        {/* Clears the location filter so distance no longer narrows the results
            (see gameDistance/matchesFilters on the Discover page). */}
        <button
          type="button"
          onClick={onReset}
          className="text-xs font-medium text-green-dark underline hover:opacity-80 cursor-pointer"
        >
          Reset
        </button>
      </div>

      <div className="relative">
        <MapPin
          className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
          size={16}
        />
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="City, street or postal code"
          className="w-full rounded-lg border border-border py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-green"
        />
      </div>

      {/* Asks the browser for the user's real position instead of typing an
          address. Same left offset (pl-3 icon, pl-9 text) as the input above,
          so the two line up. Disabled while a request is already in flight. */}
      <button
        type="button"
        onClick={handleUseCurrentLocation}
        disabled={locating}
        className="flex items-center gap-2 w-full py-1.5 pl-3 text-sm font-medium text-green-dark hover:bg-green-soft rounded-lg cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
      >
        <LocateFixed size={16} />
        {locating ? "Locating…" : "Use my current location"}
      </button>
      {locationError && <p className="text-sm text-loss pl-3">{locationError}</p>}

      {/* The suggestions — clicking one reports it to the page and (via the
          parent) closes the dropdown. */}
      {suggestions.length > 0 && (
        <ul className="border border-border rounded-lg overflow-hidden">
          {suggestions.map((suggestion, index) => (
            <li key={suggestion.display + index}>
              <button
                type="button"
                onClick={() => onSelect(suggestion)}
                className="block w-full text-left text-sm text-ink px-3 py-2 hover:bg-green-soft cursor-pointer"
              >
                {suggestion.display}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
