import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../config'
import { formatDayTime, initials, avatarColor } from '../lib/games'
import { getCurrentLocation, distanceInKm } from '../lib/location'
import FilterSidebar from '../components/discover/FilterSidebar'
import GameCard from '../components/landing/GameCard'

// Roundnet is played 2 vs 2, so a game holds 4 players.
const MAX_PLAYERS = 4

// Shape one backend game into the props the GameCard component expects.
function toCardProps(game) {
  // .find returns the first matching player, or undefined if none match.
  const carrier = game.players.find((player) => player.bringsSet)
  const host = game.players.find((player) => player.isHost)

  return {
    id: game.id,
    title: game.spot.name,
    time: formatDayTime(game.scheduledAt),
    // ELO range string for Elo games ("950–1250"), or null for Casual games.
    eloRange: game.gameType === 'Elo' ? `${game.minElo}–${game.maxElo}` : null,
    total: MAX_PLAYERS,
    players: game.players.map((player) => ({
      initials: initials(player),
      color: avatarColor(player.id),
    })),
    bringing: carrier ? `${carrier.firstName} is bringing the set` : null,
    // Every game has a host, but guard with a fallback just in case.
    host: host
      ? { initials: initials(host), name: `${host.firstName} ${host.lastName}` }
      : { initials: '?', name: 'Unknown host' },
  }
}

// The selections the page starts with — these match the highlighted pills in
// the design (3 km, Today, Any open slots, ELO). Reset returns to exactly this.
const DEFAULT_FILTERS = {
  distance: 3,
  date: 'Today',
  slots: 'Any',
  equipment: 'Any',
  gameType: 'ELO',
}

// Build the row of little chips shown above the games, derived from the current
// filters so it always matches the sidebar. We skip Equipment (the design only
// shows four chips) and word the slots/game-type chips to read naturally.
function activeChips(filters) {
  // For "Open Slots": "Any" → "Any open slots", "1" → "1 open slot" (singular),
  // any other number → "n open slots".
  let slotsChip
  if (filters.slots === 'Any') {
    slotsChip = 'Any open slots'
  } else if (filters.slots === '1') {
    slotsChip = '1 open slot'
  } else {
    slotsChip = `${filters.slots} open slots`
  }

  return [`${filters.distance} km`, filters.date, slotsChip, `${filters.gameType} Game`]
}

// Rendered inside MainLayout, which already supplies the AppNav and Footer, so
// this only builds the page body: the filter sidebar plus the games column.
export default function DiscoverPage() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [collapsed, setCollapsed] = useState(false)

  // State: the fetched open games, a loading flag, and an error message (or null).
  const [games, setGames] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // The user's current position { latitude, longitude }, or null if we don't
  // have it (not asked yet, or the user blocked the prompt). We never store it
  // anywhere — it lives only here for this page view.
  const [userLocation, setUserLocation] = useState(null)

  // Fetch the open games once, when the page first renders. The empty [] at the
  // end means "run this effect a single time, not on every render".
  useEffect(() => {
    async function loadGames() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/games`)
        if (!response.ok) {
          throw new Error('Request failed')
        }
        const data = await response.json()
        setGames(data)
      } catch {
        setError('Could not load games. Is the backend running?')
      } finally {
        setLoading(false)
      }
    }
    loadGames()
  }, [])

  // Ask the browser where the user is, once, so we can show how far each game's
  // spot is. If the user blocks the prompt (or the browser can't provide it) we
  // simply skip distances and the page keeps working as before.
  useEffect(() => {
    async function loadLocation() {
      try {
        const location = await getCurrentLocation()
        setUserLocation(location)
      } catch {
        // No location available — leave userLocation as null.
      }
    }
    loadLocation()
  }, [])

  // Distance in km from the user to a game's spot, or null if we don't have the
  // user's location yet or the spot has no coordinates.
  function gameDistance(game) {
    if (!userLocation || !game.spot) {
      return null
    }
    return distanceInKm(userLocation, game.spot)
  }

  // Return a copy of the games sorted nearest-first. Games we can't measure
  // (no distance) go to the end. We copy with [...list] so we don't mutate state.
  function sortByDistance(list) {
    return [...list].sort((a, b) => {
      const distA = gameDistance(a)
      const distB = gameDistance(b)
      if (distA === null) return 1 // a has no distance → put it after b
      if (distB === null) return -1 // b has no distance → put it after a
      return distA - distB // both known → the closer one comes first
    })
  }

  // Update one field of the filters object. We spread the existing fields and
  // then overwrite just [key] (a computed property name), so the other filters
  // keep their values and React gets a brand-new object to re-render from.
  function handleChange(key, value) {
    setFilters({ ...filters, [key]: value })
  }

  function handleReset() {
    setFilters(DEFAULT_FILTERS)
  }

  function toggleSidebar() {
    setCollapsed(!collapsed)
  }

  // Only show games that still have at least one open slot to join. A game holds
  // MAX_PLAYERS, so "fewer players than that" means there is room left.
  const joinableGames = games.filter((game) => game.players.length < MAX_PLAYERS)

  return (
    <div className="flex">
      <FilterSidebar
        filters={filters}
        onChange={handleChange}
        onReset={handleReset}
        collapsed={collapsed}
        onToggle={toggleSidebar}
      />

      <div className="flex-1 px-8 py-8">
        {/* Header: title + result count on the left, "Host a game" on the right. */}
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold">Open games in Munich</h1>
            <p className="text-ink-muted mt-1">{joinableGames.length} games found near you</p>
          </div>
          {/* Placeholder action for now — will open the "Host a game" Modal later. */}
          <button className="bg-green-dark text-white text-sm font-semibold py-2.5 px-4 rounded-lg hover:opacity-90 cursor-pointer">
            + Host a game
          </button>
        </div>

        {/* The active filters as read-only chips, derived from the sidebar state. */}
        <div className="flex flex-wrap gap-3 mt-5">
          {activeChips(filters).map((chip) => (
            <span
              key={chip}
              className="text-sm font-medium text-green-dark bg-green-soft border border-green py-1.5 px-4 rounded-full"
            >
              {chip}
            </span>
          ))}
        </div>

        {/* While loading, on error, then either the games grid or empty state. */}
        {loading ? (
          <p className="text-ink-muted mt-10">Loading games…</p>
        ) : error ? (
          <p className="text-loss mt-10">{error}</p>
        ) : joinableGames.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-8">
            {sortByDistance(joinableGames).map((game) => {
              const cardProps = toCardProps(game)
              return <GameCard key={cardProps.id} {...cardProps} distanceKm={gameDistance(game)} />
            })}
          </div>
        ) : (
          <p className="text-ink-muted mt-10">No open games match these filters yet.</p>
        )}
      </div>
    </div>
  )
}
