import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { searchAddresses } from "../../lib/geocode";

// The address input shown inside the "Location" filter pill. It searches Munich
// places/postal codes with an autocomplete list and reports the chosen place up
// via onSelect. It only owns the search box + its suggestions — the page owns the
// actual location. onSelect gets a { name, display, latitude, longitude } object.
export default function LocationFilter({ onSelect }) {
  // The text typed into the box, and the suggestions shown under it.
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);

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
      <p className="text-sm font-semibold text-ink">Your location</p>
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
