import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { API_BASE_URL } from '../config'
import { useHostEligibility } from '../hooks/useHostEligibility'
import { formatDayTime, initials, avatarColor, pictureUrl } from '../lib/games'
import { getCurrentLocation, distanceInKm } from '../lib/location'
import { takePendingAction } from '../lib/pendingAction'
import FilterBar from '../components/discover/FilterBar'
import GameCard from '../components/landing/GameCard'
import HostGameModal from '../components/games/HostGameModal'
import JoinGameModal from '../components/games/JoinGameModal'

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
      id: player.id,
      initials: initials(player),
      color: avatarColor(player.id),
      // Real profile photo; Avatar falls back to the initials circle if missing.
      src: pictureUrl(player.id),
    })),
    bringing: carrier ? `${carrier.firstName} is bringing the set` : null,
    // Every game has a host, but guard with a fallback just in case.
    host: host
      ? { initials: initials(host), name: `${host.firstName} ${host.lastName}`, src: pictureUrl(host.id) }
      : { initials: '?', name: 'Unknown host' },
    // True when the host marked this game as Premium-members-only. The card
    // shows a "Pro only" badge and (for non-Pro users) blocks joining.
    proOnly: game.proOnly,
  }
}

// The selections the page starts with. They are deliberately permissive (max
// distance, everything "Any") so the page shows all joinable games on load and
// the user narrows down from there. Reset returns to exactly this.
const DEFAULT_FILTERS = {
  distance: 20,
  date: 'Any',
  slots: 'Any',
  equipment: 'Any',
  gameType: 'Any',
}

// A "YYYY-MM-DD" calendar-day key for a date, built from the LOCAL parts so two
// dates on the same local day always match (no timezone slip).
function localDateKey(date) {
  const year = date.getFullYear()
  // getMonth() is 0-based, so +1. padStart makes "6" into "06".
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Rendered inside MainLayout, which already supplies the AppNav and Footer, so
// this only builds the page body: the filter bar plus the games grid.
export default function DiscoverPage() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS)

  // What a logged-out visitor wanted to do before they signed in: join a
  // specific game, host one, or nothing. We read it once (take = read-and-clear)
  // here with a lazy initializer, so it runs a single time on mount. "Host" is
  // handled right below (it opens the popup immediately); "join" is handled in
  // the effect further down, once the games have loaded.
  const [pending, setPending] = useState(() => takePendingAction())

  // Whether the "Host a game" popup is open. It starts open when the visitor
  // arrived here wanting to host — so they land straight on the host form.
  const [isModalOpen, setIsModalOpen] = useState(() => pending?.type === 'host')

  // The game whose "Join this game" popup is open, or null when none is. We keep
  // the whole game object (not just its id) because the Join modal needs all of
  // its details — spot coordinates, players, host — to fill the popup.
  const [selectedGame, setSelectedGame] = useState(null)

  // State: the fetched open games, a loading flag, and an error message (or null).
  const [games, setGames] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // The user's current position { latitude, longitude }, or null if we don't
  // have it (not asked yet, or the user blocked the prompt). We never store it
  // anywhere — it lives only here for this page view.
  const [userLocation, setUserLocation] = useState(null)

  // A counter we bump to re-run the fetch effect below. Starts at 0; changing it
  // is how the Join modal asks us to reload after a successful join, so the game
  // you joined (now full) drops off the list.
  const [refreshKey, setRefreshKey] = useState(0)

  // Whether the user can still host this month (free users have a monthly cap).
  // `refetch` runs after a game is created so the remaining count updates.
  const { eligibility, refetch: refetchEligibility } = useHostEligibility()

  // Fetch the open games when the page first renders, again each time
  // refreshKey changes, and once more right after we consume a pending "join"
  // (when `pending` flips to null) — that extra fetch is harmless, the popup is
  // already open by then. It never loops because `pending` only changes once.
  useEffect(() => {
    async function loadGames() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/games`)
        if (!response.ok) {
          throw new Error('Request failed')
        }
        const data = await response.json()
        setGames(data)
        // If the visitor came from the Landing page wanting to join a specific
        // game, open that game's Join popup now that we have its full details.
        // We clear `pending` either way: if the game isn't in the list anymore
        // (gone or full) there's nothing to open, so we just stop trying.
        if (pending?.type === 'join') {
          const game = data.find((item) => item.id === pending.gameId)
          if (game) setSelectedGame(game)
          setPending(null)
        }
      } catch {
        setError('Could not load games. Is the backend running?')
      } finally {
        setLoading(false)
      }
    }
    loadGames()
  }, [refreshKey, pending])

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

  // True if a game's date matches the current Date filter (a preset word, "Any",
  // or an exact "YYYY-MM-DD" picked from the date input).
  function matchesDate(game) {
    if (filters.date === 'Any') {
      return true
    }
    const when = new Date(game.scheduledAt)
    const now = new Date()

    if (filters.date === 'Today') {
      return localDateKey(when) === localDateKey(now)
    }
    if (filters.date === 'Tomorrow') {
      const tomorrow = new Date(now)
      tomorrow.setDate(now.getDate() + 1)
      return localDateKey(when) === localDateKey(tomorrow)
    }
    if (filters.date === 'This week') {
      // From the start of today until the end of the 7th day from now.
      const start = new Date(now)
      start.setHours(0, 0, 0, 0)
      const end = new Date(now)
      end.setDate(now.getDate() + 7)
      end.setHours(23, 59, 59, 999)
      return when >= start && when <= end
    }
    // Otherwise it's an exact day from the date picker.
    return localDateKey(when) === filters.date
  }

  // True if a game passes every active filter. Each block returns false as soon
  // as the game fails one filter; if it survives them all, it matches.
  function matchesFilters(game) {
    const openSlots = MAX_PLAYERS - game.players.length

    // Distance: only applies when we actually know where the user is.
    if (userLocation) {
      const distance = gameDistance(game)
      if (distance !== null && distance > filters.distance) {
        return false
      }
    }

    if (!matchesDate(game)) {
      return false
    }

    // Open Slots: a number means "at least that many"; "Any" skips the check.
    if (filters.slots !== 'Any' && openSlots < Number(filters.slots)) {
      return false
    }

    // Equipment: "Set confirmed" needs a player who is bringing the set.
    if (filters.equipment === 'Set confirmed' && !game.players.some((p) => p.bringsSet)) {
      return false
    }

    // Game Type: compare case-insensitively ("ELO" pill vs "Elo" in the data).
    if (filters.gameType !== 'Any' && game.gameType.toLowerCase() !== filters.gameType.toLowerCase()) {
      return false
    }

    return true
  }

  // The games actually shown: still has an open slot to join AND passes the
  // filters. A game holds MAX_PLAYERS, so fewer players means there is room left.
  const visibleGames = games.filter(
    (game) => game.players.length < MAX_PLAYERS && matchesFilters(game)
  )

  // True when at least one filter is set to something other than its default —
  // used to decide whether to show the "Reset all" link.
  const filtersModified = Object.keys(DEFAULT_FILTERS).some(
    (key) => filters[key] !== DEFAULT_FILTERS[key]
  )

  return (
    <div className="px-8 py-8">
      {/* Header: title + result count on the left, "Host a game" on the right. */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold">Open games in Munich</h1>
          <p className="text-ink-muted mt-1">{visibleGames.length} games found near you</p>
        </div>
        {/* Host button + a limit line right under it. We show the limit as
            visible text (not a hover title) because a disabled button never
            fires hover events, so a tooltip would be unreachable. */}
        <div className="flex flex-col items-end gap-1">
          <button
            onClick={() => setIsModalOpen(true)}
            disabled={!eligibility?.canHost}
            className="bg-green-dark text-white text-sm font-semibold py-2.5 px-4 rounded-lg hover:opacity-90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
            + Host a game
          </button>
          {/* Only free users (isPremium false) see a limit line; premium users
              host unlimited, so nothing shows for them. */}
          {eligibility && !eligibility.isPremium && (
            eligibility.canHost ? (
              <p className="text-xs text-ink-muted">
                {eligibility.remaining} of {eligibility.limit} free games left this month
              </p>
            ) : (
              <p className="text-xs text-loss">
                {/* {" "} is a literal space so there's a gap before the link. */}
                You’ve used all {eligibility.limit} free games this month.{" "}
                <Link to="/choose-subscription" className="font-semibold underline">
                  Upgrade to Pro
                </Link>
              </p>
            )
          )}
        </div>
      </div>

      {/* The same "Host a game" popup the Games page uses. */}
      <HostGameModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreated={refetchEligibility}
      />

      {/* The "Join this game" popup. blurPlayers is left off (defaults to false)
          because Discover is for logged-in users, so we show real photos here.
          onJoined refetches the list so the game you joined drops off. */}
      <JoinGameModal
        open={selectedGame !== null}
        game={selectedGame}
        onClose={() => setSelectedGame(null)}
        onJoined={() => setRefreshKey((key) => key + 1)}
      />

      {/* The horizontal filter bar: one pill per filter, each opening a dropdown. */}
      <FilterBar
        filters={filters}
        onChange={handleChange}
        onReset={handleReset}
        showReset={filtersModified}
      />

      {/* While loading, on error, then either the games grid or empty state. */}
      {loading ? (
        <p className="text-ink-muted mt-10">Loading games…</p>
      ) : error ? (
        <p className="text-loss mt-10">{error}</p>
      ) : visibleGames.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-8">
          {sortByDistance(visibleGames).map((game) => {
            const cardProps = toCardProps(game)
            return (
              <GameCard
                key={cardProps.id}
                {...cardProps}
                distanceKm={gameDistance(game)}
                onJoin={() => setSelectedGame(game)}
              />
            )
          })}
        </div>
      ) : (
        <p className="text-ink-muted mt-10">No open games match these filters yet.</p>
      )}
    </div>
  )
}
