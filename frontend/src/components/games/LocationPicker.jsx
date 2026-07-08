import { useRef, useState } from 'react'
// react-map-gl v8 splits its engines: the Mapbox map lives under /mapbox.
// NavigationControl is the small +/− zoom button box.
import Map, { NavigationControl } from 'react-map-gl/mapbox'
// The map's own stylesheet — without it the tiles/controls render broken.
import 'mapbox-gl/dist/mapbox-gl.css'
import { MapPin } from 'lucide-react'
import { MAPBOX_TOKEN } from '../../config'

// Mapbox Geocoding API v6. Forward = text -> coords, reverse = coords -> text.
const GEOCODE_URL = 'https://api.mapbox.com/search/geocode/v6'

// Fallback centre for the map when we don't know where the user is (they
// blocked location, or the browser can't provide it).
const MUNICH = { longitude: 11.582, latitude: 48.135, zoom: 11 }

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

// coords -> place name. Runs after the user drags the map to a new centre.
async function reverseGeocode(longitude, latitude) {
  try {
    const url = `${GEOCODE_URL}/reverse?longitude=${longitude}&latitude=${latitude}&limit=1&access_token=${MAPBOX_TOKEN}`
    const response = await fetch(url)
    if (!response.ok) return null
    const data = await response.json()
    // ?.[0] safely reads the first match, or undefined if there are none.
    const feature = data.features?.[0]
    if (!feature) return null
    return toPlace(feature, longitude, latitude)
  } catch {
    return null
  }
}

// text -> place. Runs when the user types a name and presses Enter. `proximity`
// ({ longitude, latitude }) biases results towards where the map is currently
// looking, so a search for "Rewe" finds the nearest one, not one in Munich.
async function forwardGeocode(query, proximity) {
  try {
    // encodeURIComponent escapes spaces and other special characters in the query.
    const url = `${GEOCODE_URL}/forward?q=${encodeURIComponent(query)}&limit=1&proximity=${proximity.longitude},${proximity.latitude}&access_token=${MAPBOX_TOKEN}`
    const response = await fetch(url)
    if (!response.ok) return null
    const data = await response.json()
    const feature = data.features?.[0]
    if (!feature) return null
    // Forward results carry their own coordinates in the geometry.
    const [longitude, latitude] = feature.geometry.coordinates
    return toPlace(feature, longitude, latitude)
  } catch {
    return null
  }
}

// A location picker: search by name OR drag the map under a fixed centre pin.
// Reports the chosen place to the parent via onChange({ name, address, lat, lng }).
// `center` ({ latitude, longitude }) is where the map starts — the user's own
// location, passed down from the page. It's optional; we fall back to Munich.
export default function LocationPicker({ onChange, center }) {
  // A handle to the live map so we can fly it to a searched location.
  const mapRef = useRef(null)
  // The text shown in the search box.
  const [query, setQuery] = useState('')
  // A counter that tracks the newest map move. Each reverse-geocode takes a
  // "ticket" from it; when the network reply comes back we only commit it if
  // its ticket is still the newest, so a slow reply for an old pin position
  // can't overwrite a newer one.
  const latestMove = useRef(0)

  // Where the map opens. If we know the user's location, start there (zoomed in
  // to street level); otherwise fall back to the Munich overview. The map is
  // remounted every time the modal opens, so this is read fresh each time.
  const initialViewState = center
    ? { longitude: center.longitude, latitude: center.latitude, zoom: 13 }
    : MUNICH

  // After any map move (drag OR a flyTo), the centre is the chosen point.
  async function handleMoveEnd(event) {
    const { longitude, latitude } = event.viewState
    // Pre-increment: bump the counter, then keep the new value as this move's
    // ticket number.
    const requestId = ++latestMove.current
    const place = await reverseGeocode(longitude, latitude)
    // If another move started while we were waiting, latestMove moved on and our
    // ticket is stale — drop this result so it can't commit the previous pin.
    if (requestId !== latestMove.current) return
    if (place) {
      setQuery(place.name)
      onChange(place)
    }
  }

  // Enter in the search box jumps the map to the typed place.
  async function handleSearch(event) {
    if (event.key !== 'Enter') return
    event.preventDefault() // don't submit the surrounding "Host a game" form
    // Bias search results toward the map's current centre (or Munich fallback).
    const place = await forwardGeocode(query, center ?? MUNICH)
    if (place && mapRef.current) {
      mapRef.current.flyTo({ center: [place.longitude, place.latitude], zoom: 14 })
      // handleMoveEnd fires when the fly animation ends and updates everything.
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
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleSearch}
          placeholder="Search for a place"
          className="w-full rounded-lg border border-border py-3 pl-12 pr-4 text-ink placeholder:text-ink-muted focus:outline-none focus:border-green"
        />
      </div>

      {/* Map with a pin fixed to the centre; the map slides underneath it. */}
      <div className="relative h-56 overflow-hidden rounded-lg border border-border">
        <Map
          ref={mapRef}
          mapboxAccessToken={MAPBOX_TOKEN}
          initialViewState={initialViewState}
          mapStyle="mapbox://styles/mapbox/streets-v12"
          onMoveEnd={handleMoveEnd}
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
