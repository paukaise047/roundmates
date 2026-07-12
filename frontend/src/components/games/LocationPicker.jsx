import { useEffect, useRef, useState } from 'react'
// react-map-gl v8 splits its engines: the Mapbox map lives under /mapbox.
// NavigationControl is the small +/− zoom button box.
import Map, { NavigationControl } from 'react-map-gl/mapbox'
// The map's own stylesheet — without it the tiles/controls render broken.
import 'mapbox-gl/dist/mapbox-gl.css'
import { MapPin } from 'lucide-react'
import { MAPBOX_TOKEN } from '../../config'
// The shared toast popup, so we can warn when a spot lands outside Germany.
import { useToast } from '../../hooks/useToast'
// Germany-restricted address autocomplete, shared with the Discover location
// filter (lib/geocode). We reuse it so both search boxes behave the same.
import { searchAddresses } from '../../lib/geocode'

// Mapbox Geocoding API v6. Forward = text -> coords, reverse = coords -> text.
const GEOCODE_URL = 'https://api.mapbox.com/search/geocode/v6'

// Fallback centre for the map when we don't know where the user is (they
// blocked location, or the browser can't provide it).
const MUNICH = { longitude: 11.582, latitude: 48.135, zoom: 11 }

// The map may not be dragged/zoomed outside these corners, so the picker stays
// inside Germany. Mapbox wants [[west, south], [east, north]] — i.e. the
// south-west corner first, then the north-east one. These are Germany's rough
// bounding box (a little padding included so the edges aren't cut off tight).
const GERMANY_BOUNDS = [
  [5.5, 47.2], // south-west: near the Swiss/French corner
  [15.2, 55.2], // north-east: near the Baltic/Polish corner
]

// Pull the bits we need out of one Mapbox feature into our own Spot shape.
function toPlace(feature, longitude, latitude) {
  const props = feature.properties
  // context holds the areas that *contain* this point (neighborhood, city...).
  const context = props.context ?? {}
  return {
    // A friendly area name for the player, not the exact street. Fall back
    // through neighborhood -> locality -> whatever the feature itself is named.
    name: context.neighborhood?.name ?? context.locality?.name ?? props.name,
    // full_address is the long one; place_formatted is the fallback.
    address: props.full_address ?? props.place_formatted,
    longitude,
    latitude,
  }
}

// coords -> { place, countryCode }. Runs after the user drags the map to a new
// centre. We return the country code alongside the place so the caller can
// reject spots outside Germany. Returns null only on a genuine failure (network
// error, or no match) — that's different from "found, but not in Germany", which
// still returns an object (with a non-'de' countryCode).
async function reverseGeocode(longitude, latitude) {
  try {
    const url = `${GEOCODE_URL}/reverse?longitude=${longitude}&latitude=${latitude}&limit=1&access_token=${MAPBOX_TOKEN}`
    const response = await fetch(url)
    if (!response.ok) return null
    const data = await response.json()
    // ?.[0] safely reads the first match, or undefined if there are none.
    const feature = data.features?.[0]
    if (!feature) return null
    // context.country carries the ISO country code (e.g. "de") for the point.
    const countryCode = feature.properties.context?.country?.country_code
    return { place: toPlace(feature, longitude, latitude), countryCode }
  } catch {
    return null
  }
}

// A location picker: search by name OR drag the map under a fixed centre pin.
// Reports the chosen place to the parent via onChange({ name, address, lat, lng }).
// `center` ({ latitude, longitude }) is where the map starts — the user's own
// location, passed down from the page. It's optional; we fall back to Munich.
export default function LocationPicker({ onChange, center }) {
  // The shared toast popup, so we can warn when a spot is outside Germany.
  const showToast = useToast()
  // A handle to the live map so we can fly it to a searched location.
  const mapRef = useRef(null)
  // The text shown in the search box.
  const [query, setQuery] = useState('')
  // A counter that tracks the newest map move. Each reverse-geocode takes a
  // "ticket" from it; when the network reply comes back we only commit it if
  // its ticket is still the newest, so a slow reply for an old pin position
  // can't overwrite a newer one.
  const latestMove = useRef(0)

  // Address suggestions for the autocomplete dropdown, plus a timer we use to
  // debounce the lookup (see handleQueryChange).
  const [suggestions, setSuggestions] = useState([])
  const searchTimer = useRef(null)

  // Cancel any pending debounced search if the picker unmounts (modal closed),
  // so the timer can't fire setSuggestions on a component that's gone.
  useEffect(() => () => clearTimeout(searchTimer.current), [])

  // Where the map opens. If we know the user's location, start there (zoomed in
  // to street level); otherwise fall back to the Munich overview. The map is
  // remounted every time the modal opens, so this is read fresh each time.
  const initialViewState = center
    ? { longitude: center.longitude, latitude: center.latitude, zoom: 13 }
    : MUNICH

  // The last centre we accepted as being inside Germany. We fly back here when a
  // move lands outside Germany. Seeded with the opening centre (the user's own
  // location, or the Munich fallback — both expected to be in Germany), so there
  // is always a valid spot to snap back to, even on the very first move.
  const lastValidCenter = useRef(initialViewState)

  // After any map move (drag OR a flyTo), the centre is the chosen point.
  async function handleMoveEnd(event) {
    const { longitude, latitude } = event.viewState
    // Pre-increment: bump the counter, then keep the new value as this move's
    // ticket number.
    const requestId = ++latestMove.current
    const result = await reverseGeocode(longitude, latitude)
    // If another move started while we were waiting, latestMove moved on and our
    // ticket is stale — drop this result so it can't commit the previous pin.
    if (requestId !== latestMove.current) return
    // Lookup failed (network error / no match): leave the current spot as-is.
    if (!result) return
    // Outside Germany: don't commit it. Warn the user and fly the map back to the
    // last valid German centre. toLowerCase() is a defensive guard — Mapbox
    // already returns lowercase, but this can't break if that ever changes.
    if (result.countryCode?.toLowerCase() !== 'de') {
      showToast('Please pick a spot inside Germany.', false)
      // The fly-back is itself a move, so it re-runs handleMoveEnd; because its
      // target is a valid German point, that pass commits it with no toast and no
      // loop. We don't call onChange here, so the parent keeps its last valid spot.
      mapRef.current?.flyTo({
        center: [lastValidCenter.current.longitude, lastValidCenter.current.latitude],
      })
      return
    }
    // Valid German point: remember it, then commit it up to the parent.
    lastValidCenter.current = { longitude, latitude }
    setSuggestions([]) // a committed move closes any open autocomplete list
    setQuery(result.place.name)
    onChange(result.place)
  }

  // Type -> debounced, Germany-restricted address search (searchAddresses uses
  // country=de). We update the box immediately, then wait 250ms after the last
  // keystroke before asking Mapbox, so we don't fire a request on every letter.
  // Under 2 characters clears the list. Map moves set `query` directly (not
  // through here), so dragging the map never reopens this dropdown.
  function handleQueryChange(value) {
    setQuery(value)
    clearTimeout(searchTimer.current)
    const text = value.trim()
    if (text.length < 2) {
      setSuggestions([])
      return
    }
    searchTimer.current = setTimeout(async () => {
      const results = await searchAddresses(text)
      setSuggestions(results)
    }, 250)
  }

  // Fly the map to a picked suggestion and close the list; handleMoveEnd then
  // reverse-geocodes the new centre and reports the spot up, exactly like a
  // manual drag. We show the suggestion's short name in the box right away.
  function selectSuggestion(place) {
    setQuery(place.name)
    setSuggestions([])
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [place.longitude, place.latitude], zoom: 15 })
    }
  }

  // Enter picks the first match so keyboard users don't need the mouse. If the
  // debounce hasn't filled the list yet, we look it up once here. preventDefault
  // stops it submitting the surrounding "Host a game" form.
  async function handleSearch(event) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    let list = suggestions
    if (list.length === 0) {
      list = await searchAddresses(query.trim())
    }
    if (list.length > 0) {
      selectSuggestion(list[0])
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Search box — type a place and press Enter. */}
      <div className="relative">
        <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" size={20} />
        <input
          type="text"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          onKeyDown={handleSearch}
          placeholder="City, street or postal code"
          className="w-full rounded-lg border border-border py-3 pl-12 pr-4 text-ink placeholder:text-ink-muted focus:outline-none focus:border-green"
        />
        {/* Autocomplete suggestions, overlaid on the map below (z-20). Clicking
            one flies the map there (see selectSuggestion). Germany-only, the
            same list the Discover location filter shows. */}
        {suggestions.length > 0 && (
          <ul className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-border bg-card shadow-card">
            {suggestions.map((suggestion, index) => (
              <li key={suggestion.display + index}>
                <button
                  type="button"
                  onClick={() => selectSuggestion(suggestion)}
                  className="block w-full cursor-pointer px-4 py-2 text-left text-sm text-ink hover:bg-green-soft"
                >
                  {suggestion.display}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Map with a pin fixed to the centre; the map slides underneath it. */}
      <div className="relative h-56 overflow-hidden rounded-lg border border-border">
        <Map
          ref={mapRef}
          mapboxAccessToken={MAPBOX_TOKEN}
          initialViewState={initialViewState}
          mapStyle="mapbox://styles/mapbox/streets-v12"
          onMoveEnd={handleMoveEnd}
          // Keep the view locked to Germany: the map can't be panned past these
          // corners, and it can't be zoomed out far enough to leave them behind.
          maxBounds={GERMANY_BOUNDS}
          style={{ width: '100%', height: '100%' }}
        >
          {/* The +/− zoom buttons, top-right. showCompass={false} hides the
              rotate compass since we keep the pin centred and don't rotate. */}
          <NavigationControl position="top-right" showCompass={false} />
        </Map>
        {/* Fixed centre pin. The wrapper is non-interactive so drags pass
            through to the map; -translate-y-full puts the tip on the centre. */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full pointer-events-none">
          {/* Solid green teardrop, with a soft shadow that follows its shape. */}
          <MapPin size={40} fill="currentColor" stroke="none" className="text-green-dark drop-shadow-md" />
          {/* White dot laid over the pin's round head (~42% down from its top). */}
          <span className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-white" />
        </div>
      </div>
    </div>
  )
}
