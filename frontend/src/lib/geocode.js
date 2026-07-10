// Geocoding helpers for the landing page, using Mapbox's Geocoding API v6.
// "Forward" turns text (a city or postal code) into coordinates; "reverse" turns
// coordinates into a place name. These mirror the same two calls used inside
// components/games/LocationPicker.jsx — kept here as a small, separate copy so the
// public landing page doesn't depend on the logged-in Host-game flow.
import { MAPBOX_TOKEN } from '../config'

const GEOCODE_URL = 'https://api.mapbox.com/search/geocode/v6'

// Center of Munich, used to bias forward lookups so "80809" or "Westpark" resolve
// to the Munich one rather than a same-named place elsewhere.
const MUNICH = { longitude: 11.575, latitude: 48.137 }

// Pull a city-ish label out of one Mapbox feature. `context` holds the areas that
// contain the point; we prefer the city ("place"), then the locality, then the
// feature's own name. `?.` (optional chaining) reads safely if a level is missing,
// and `??` (nullish coalescing) falls through to the next option.
function labelOf(feature) {
  const context = feature.properties.context ?? {}
  return context.place?.name ?? context.locality?.name ?? feature.properties.name
}

// coords -> { name, latitude, longitude } (or null on any failure).
export async function reverseGeocode(longitude, latitude) {
  try {
    const url = `${GEOCODE_URL}/reverse?longitude=${longitude}&latitude=${latitude}&limit=1&access_token=${MAPBOX_TOKEN}`
    const response = await fetch(url)
    if (!response.ok) return null
    const data = await response.json()
    // ?.[0] safely reads the first match, or undefined if there are none.
    const feature = data.features?.[0]
    if (!feature) return null
    return { name: labelOf(feature), latitude, longitude }
  } catch {
    return null
  }
}

// text -> up to 5 matches for an autocomplete dropdown. Each item is
// { name, display, latitude, longitude }: `name` is the short chip label, `display`
// is the full text shown in the list. Returns [] on no matches or any failure.
// `autocomplete=true` lets partial words match ("Münc" -> "München"); `types`
// keeps results to cities / postal codes rather than individual streets.
// `country=de` limits results to Germany so foreign cities don't show up.
export async function searchCities(query) {
  try {
    const url = `${GEOCODE_URL}/forward?q=${encodeURIComponent(query)}&limit=5&autocomplete=true&types=place,locality,postcode,neighborhood,region&country=de&proximity=${MUNICH.longitude},${MUNICH.latitude}&access_token=${MAPBOX_TOKEN}`
    const response = await fetch(url)
    if (!response.ok) return []
    const data = await response.json()
    const features = data.features ?? []
    return features.map((feature) => {
      const [longitude, latitude] = feature.geometry.coordinates
      return {
        name: labelOf(feature),
        display:
          feature.properties.full_address ?? feature.properties.place_formatted ?? labelOf(feature),
        latitude,
        longitude,
      }
    })
  } catch {
    return []
  }
}

// text -> up to 5 matches for the Discover location field, same item shape as
// searchCities. The difference: `types` includes `address`/`street` so a real
// street address resolves, and `country=de` keeps results in Germany so a house
// number like "140" can't match a foreign postal code (e.g. 14000 in Prague).
export async function searchAddresses(query) {
  try {
    const url = `${GEOCODE_URL}/forward?q=${encodeURIComponent(query)}&limit=5&autocomplete=true&types=address,street,place,locality,neighborhood,postcode&country=de&proximity=${MUNICH.longitude},${MUNICH.latitude}&access_token=${MAPBOX_TOKEN}`
    const response = await fetch(url)
    if (!response.ok) return []
    const data = await response.json()
    const features = data.features ?? []
    return features.map((feature) => {
      const [longitude, latitude] = feature.geometry.coordinates
      return {
        // properties.name is the most specific label (e.g. "Arnulfstraße 140"),
        // which is what the user typed and picked.
        name: feature.properties.name ?? labelOf(feature),
        display:
          feature.properties.full_address ?? feature.properties.place_formatted ?? labelOf(feature),
        latitude,
        longitude,
      }
    })
  } catch {
    return []
  }
}

// text (city or postal code) -> { name, latitude, longitude } (or null).
export async function forwardGeocode(query) {
  try {
    // proximity biases results towards Munich; encodeURIComponent escapes spaces.
    // country=de limits results to Germany so foreign cities don't resolve.
    const url = `${GEOCODE_URL}/forward?q=${encodeURIComponent(query)}&limit=1&country=de&proximity=${MUNICH.longitude},${MUNICH.latitude}&access_token=${MAPBOX_TOKEN}`
    const response = await fetch(url)
    if (!response.ok) return null
    const data = await response.json()
    const feature = data.features?.[0]
    if (!feature) return null
    // Forward results carry their own coordinates in the geometry ([lng, lat]).
    const [longitude, latitude] = feature.geometry.coordinates
    return { name: labelOf(feature), latitude, longitude }
  } catch {
    return null
  }
}
