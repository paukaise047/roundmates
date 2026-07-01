import { API_BASE_URL } from '../config'

// Small pure helpers for the Games page. "Pure" = same input always gives the
// same output with no side effects, which makes them easy to read and reuse.

// The public endpoint that serves a user's profile photo. We build the URL the
// same way everywhere (player slots, contact rows, game cards) so the picture is
// consistent. The Avatar component falls back to the initials circle if the user
// has no photo (the endpoint 404s) or it fails to load.
export function pictureUrl(id) {
  return `${API_BASE_URL}/api/users/${id}/picture`
}

// Turn an ISO timestamp into a short label like "Today · 17:00",
// "Tomorrow · 17:00", or "Mon, 6 May · 18:30".
export function formatDayTime(iso) {
  const date = new Date(iso)
  const now = new Date()

  // Compare only the calendar day (year + month + date), ignoring the time.
  function sameDay(a, b) {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    )
  }

  // A copy of "now" moved one day forward, used for the "Tomorrow" check.
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)

  let day
  if (sameDay(date, now)) {
    day = 'Today'
  } else if (sameDay(date, tomorrow)) {
    day = 'Tomorrow'
  } else {
    // e.g. "Mon, 6 May" — toLocaleDateString formats a date for a locale.
    day = date.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    })
  }

  // e.g. "18:30" in 24-hour form.
  const time = date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })

  return `${day} · ${time}`
}

// First letters of first + last name, e.g. {firstName:'Helen', lastName:'Vedder'} → "HV".
export function initials(player) {
  return `${player.firstName[0]}${player.lastName[0]}`.toUpperCase()
}

// A small fixed set of avatar colors (taken from the design).
const AVATAR_COLORS = ['#3d8c73', '#c47f3d', '#5b6b64', '#8a5cc4', '#4a90c4']

// Pick a stable color for a player from the palette above. The same id always
// maps to the same color, so a player looks consistent across cards.
export function avatarColor(id) {
  // Add up the character codes of the id, then wrap into the palette length
  // with the remainder operator (%), giving an index 0..AVATAR_COLORS.length-1.
  let sum = 0
  for (const char of id) {
    sum += char.charCodeAt(0)
  }
  return AVATAR_COLORS[sum % AVATAR_COLORS.length]
}

// Format an ELO change for display: 12 → "+12", -8 → "-8", 0 → "0".
// Returns null when the backend hasn't sent a value yet (null/undefined), so the
// caller can show a placeholder like "ELO —" instead of "+null".
// `delta == null` (with ==, not ===) is true for BOTH null and undefined.
export function formatEloDelta(delta) {
  if (delta == null) {
    return null
  }
  // A leading "+" only for positive numbers; negatives already carry their "-".
  return delta > 0 ? `+${delta}` : `${delta}`
}
