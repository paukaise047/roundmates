import { BACKEND_URL } from '../config'

// Small pure helpers for the Games page. "Pure" = same input always gives the
// same output with no side effects, which makes them easy to read and reuse.

// The public endpoint that serves a user's profile photo. We build the URL the
// same way everywhere (player slots, contact rows, game cards) so the picture is
// consistent. The Avatar component falls back to the initials circle if the user
// has no photo (the endpoint 404s) or it fails to load.
export function pictureUrl(id) {
  return `${BACKEND_URL}/users/${id}/picture`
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

// --- Helpers that shape one backend game into what a card needs. ---
// These are pure (state-free), so they live here next to the other game helpers
// and the Games page just imports them.

// A game counts as "live" once the current time is at or past its start time.
// Anything before that is still "upcoming".
export function isLiveNow(iso) {
  const start = new Date(iso)
  const now = new Date()
  // getTime() is ms since 1970, so this is true from scheduledAt onward.
  return now.getTime() >= start.getTime()
}

// ELO range string for Elo games ("950–1250"), or null for Casual games.
export function eloRange(game) {
  if (game.gameType === 'Elo') {
    return `${game.minElo}–${game.maxElo}`
  }
  return null
}

// "Helen V. is bringing the set" — or null if nobody is bringing it.
export function bringingText(game) {
  // .find returns the first matching player, or undefined if none match.
  const carrier = game.players.find((player) => player.bringsSet)
  if (!carrier) {
    return null
  }
  // First name + last-name initial, e.g. "Joshua B.".
  return `${carrier.firstName} ${carrier.lastName[0]}. is bringing the set`
}

// Add an `isYou` flag to each player so the card can highlight the logged-in
// user. (...player spreads the existing fields, then we add isYou.)
// `userId` is the logged-in user's id (the `/me` object's `id`); it may be
// undefined while the user is still loading, in which case nobody is "you" yet.
export function withYouFlag(players, userId) {
  return players.map((player) => ({
    ...player,
    isYou: player.id === userId,
  }))
}

// Shape one player into the small object an Avatar needs, plus a short name.
// Used for the roster row and both teams in every round.
function toAvatar(player) {
  return {
    id: player.id,
    initials: initials(player),
    color: avatarColor(player.id),
    src: pictureUrl(player.id),
    // e.g. "Jonas W." — first name + last initial.
    name: `${player.firstName} ${player.lastName[0]}.`,
  }
}

// Is this player the logged-in user? .some() returns true if ANY team member
// matches, so we use it to find which side the user played on in a round.
function userOnTeam(team, userId) {
  return team.some((player) => player.id === userId)
}

// A game is made of rounds, each with two teams and a score. This maps a
// finished game to everything ResultCard shows. The game-level and per-round ELO
// change aren't in the endpoint yet, so those stay null and the card shows "—".
export function toResultProps(game, userId) {
  // "All players who played", deduped by id. A Set remembers ids we've already
  // added; .filter keeps a player only the first time we see their id, so a
  // player listed twice in game.players shows a single avatar.
  const seen = new Set()
  const players = game.players
    .filter((player) => {
      if (seen.has(player.id)) {
        return false
      }
      seen.add(player.id)
      return true
    })
    .map(toAvatar)

  // Count the user's wins/losses across rounds, and shape each round for the
  // expanded view. `rounds` may be missing on odd data, so default to [].
  let wins = 0
  let losses = 0
  const rounds = (game.rounds || []).map((round) => {
    const onTeamA = userOnTeam(round.teamA, userId)
    const onTeamB = userOnTeam(round.teamB, userId)

    // Put the logged-in user's team on the LEFT so it's always in the same
    // place across rounds. When the user isn't in this round, keep the original
    // order (teamA left, teamB right).
    let leftTeam = round.teamA
    let rightTeam = round.teamB
    let leftScore = round.scoreTeamA
    let rightScore = round.scoreTeamB
    if (onTeamB) {
      leftTeam = round.teamB
      rightTeam = round.teamA
      leftScore = round.scoreTeamB
      rightScore = round.scoreTeamA
    }

    // A round whose result the players never agreed on. It has no valid
    // outcome, so we don't color it or count it toward the record.
    const isUnresolved = round.phase === 'Unresolved'

    // From the user's perspective: 'win' / 'loss' / null (tie, unresolved, or
    // the user wasn't on either team in this round — e.g. they subbed out). Now
    // that the user's team is on the left, leftScore is "your" score.
    let result = null
    if ((onTeamA || onTeamB) && !isUnresolved) {
      if (leftScore > rightScore) {
        result = 'win'
        wins += 1
      } else if (leftScore < rightScore) {
        result = 'loss'
        losses += 1
      }
    }

    // Show the logged-in user as the leftmost avatar on their (left) team. A
    // stable sort keeps the other player in place; the user (if in this round)
    // moves to the front.
    const orderedLeftTeam = [...leftTeam].sort((a, b) => {
      if (a.id === userId) return -1 // a is you → a goes first
      if (b.id === userId) return 1 // b is you → b goes first
      return 0 // neither is you → keep their order
    })

    return {
      number: round.roundNumber,
      leftScore,
      rightScore,
      leftTeam: orderedLeftTeam.map(toAvatar),
      rightTeam: rightTeam.map(toAvatar),
      // ?? keeps a real 0 but turns null/undefined into null for the placeholder.
      eloDelta: round.eloChange ?? null,
      result,
      // The round's lifecycle phase, so the card can grey out unresolved rounds.
      phase: round.phase,
    }
  })

  return {
    id: game.id,
    place: game.spot.name,
    datetime: formatDayTime(game.scheduledAt),
    players,
    wins,
    losses,
    eloDelta: game.eloChange ?? null,
    rounds,
    // Casual games don't affect ELO, so the card hides all ELO bits.
    isElo: game.gameType === 'Elo',
    // The host never entered results — the card greys itself out.
    noResults: game.status === 'NoResultsSubmitted',
  }
}
