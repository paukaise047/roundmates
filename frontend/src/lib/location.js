// Helpers for the location feature. We never store the user's location — we ask
// the browser for it fresh whenever a page needs it, and keep it only in state.

// Ask the browser for the user's current position.
// Returns a Promise of { latitude, longitude }. The Promise rejects if the
// browser has no geolocation support, or if the user blocks the permission prompt.
export function getCurrentLocation() {
  // navigator.geolocation is callback-based, so we wrap it in a Promise. That
  // lets callers use it with async/await like the rest of our code.
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      // Success: the browser hands us a position; we keep just the two numbers.
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      // Error: e.g. the user clicked "Block". Pass the error on to the caller.
      (error) => reject(error),
    )
  })
}

// Distance in kilometers between two { latitude, longitude } points, using the
// Haversine formula (the great-circle distance between two points on a sphere).
export function distanceInKm(from, to) {
  const earthRadiusKm = 6371

  // The formula works in radians, but our coordinates are in degrees, so we
  // convert every angle first.
  const toRadians = (degrees) => (degrees * Math.PI) / 180

  const dLat = toRadians(to.latitude - from.latitude)
  const dLng = toRadians(to.longitude - from.longitude)

  // `a` is the square of half the chord length between the points. `** 2` is
  // exponentiation (the value squared); Math.sin/Math.cos expect radians.
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(dLng / 2) ** 2

  // Turn that back into an angle and multiply by the Earth's radius to get km.
  return earthRadiusKm * 2 * Math.asin(Math.sqrt(a))
}

// Turn a distance in km into a short label like "450 m away" or "3.2 km away".
export function formatDistance(km) {
  if (km < 1) {
    // Under a kilometre, show whole metres (Math.round → nearest integer).
    return `${Math.round(km * 1000)} m away`
  }
  // Otherwise one decimal place, e.g. 3.24 → "3.2 km away".
  return `${km.toFixed(1)} km away`
}

// Build a Google Maps URL that opens centered on a spot's coordinates with a
// pin dropped there. `api=1` is Google's documented, key-free URL format, so
// this needs no API key or SDK. Opens the Google Maps app on mobile, the
// website on desktop.
export function googleMapsUrl({ latitude, longitude }) {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
}
