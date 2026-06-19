import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../config'
import { useUser } from '../hooks/useUser'
import { formatDayTime, initials, avatarColor } from '../lib/games'
import { getCurrentLocation, distanceInKm } from '../lib/location'
import MyGameCard from '../components/games/MyGameCard'
import ResultCard from '../components/games/ResultCard'
import HostGameModal from '../components/ui/Modal'
import EnterResultsModal from '../components/games/enter-results/EnterResultsModal'
import LocationPicker from '../components/games/LocationPicker'
import Toggle from '../components/ui/Toggle'
import { Calendar, Clock } from 'lucide-react'

// --- Small helpers that shape one backend game into what a card needs. ---

// A game counts as "live" from 30 minutes before its start time onward.
// Anything earlier than that is still "upcoming".
function isLiveNow(iso) {
  const start = new Date(iso)
  const now = new Date()
  // 30 minutes expressed in milliseconds (getTime() is ms since 1970).
  const liveFrom = start.getTime() - 30 * 60 * 1000
  return now.getTime() >= liveFrom
}

// ELO range string for Elo games ("950–1250"), or null for Casual games.
function eloRange(game) {
  if (game.gameType === 'Elo') {
    return `${game.minElo}–${game.maxElo}`
  }
  return null
}

// "Helen is bringing the set" — or null if nobody is bringing it.
function bringingText(game) {
  // .find returns the first matching player, or undefined if none match.
  const carrier = game.players.find((player) => player.bringsSet)
  if (!carrier) {
    return null
  }
  return `${carrier.firstName} is bringing the set`
}

// Add an `isYou` flag to each player so the card can highlight the logged-in
// user. (...player spreads the existing fields, then we add isYou.)
// `userId` is the logged-in user's id (the `/me` object's `_id`); it may be
// undefined while the user is still loading, in which case nobody is "you" yet.
function withYouFlag(players, userId) {
  return players.map((player) => ({
    ...player,
    isYou: player.id === userId,
  }))
}

// Map a finished game to ResultCard props. Score / result / ELO change aren't
// in the endpoint yet, so we leave them out and ResultCard shows placeholders.
function toResultProps(game, userId) {
  const opponents = game.players.filter((player) => player.id !== userId)
  return {
    place: game.spot.name,
    datetime: formatDayTime(game.scheduledAt),
    opponents: opponents.map((player) => ({
      initials: initials(player),
      color: avatarColor(player.id),
    })),
    // e.g. "Jonas W., Helen V."
    names: opponents.map((player) => `${player.firstName} ${player.lastName[0]}.`).join(', '),
  }
}

export default function GamesPage() {
  // The logged-in user from the shared context (null until /me resolves).
  // We only need their id to tell which player in each game is "you".
  const user = useUser()
  const userId = user?._id

  // State: the fetched games, a loading flag, and an error message (or null) as well as modal state.
  const [games, setGames] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [spot, setSpot] = useState(null)
  const [gameType, setGameType] = useState('Casual')
  const [bringingSet, setBringingSet] = useState(false)
  const [premiumOnly, setPremiumOnly] = useState(false)
  const [shareNumber, setShareNumber] = useState(true)
    // The game whose modal is currently open, or null if no modal is shown.
  const [activeGame, setActiveGame] = useState(null)

  // The user's current position { latitude, longitude }, or null if we don't
  // have it (not asked yet, or the user blocked the prompt). We never store it
  // anywhere — it lives only here for this page view.
  const [userLocation, setUserLocation] = useState(null)

  // Handles the "Host a game" form submission.
  function handleSubmit(e) {
    e.preventDefault()      // stop the browser's default page reload
    // TODO: read form values and POST the new game to the backend.
    setIsModalOpen(false)   // close the modal for now
  }

  // Fetch the user's games once, when the page first renders. The empty [] at
  // the end means "run this effect a single time, not on every render".
  useEffect(() => {
    async function loadGames() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/games/mine`)
        if (!response.ok) {
          throw new Error('Request failed')
        }
        const data = await response.json()
        setGames(data)
      } catch {
        // We don't need the error object itself, just show a friendly message.
        setError('Could not load your games. Is the backend running?')
      } finally {
        // Runs whether the try succeeded or failed: stop showing the loader.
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
  // (no distance) go to the end. We copy with [...list] so we don't mutate the
  // original array, and .sort's callback returns a negative/0/positive number to
  // say whether a comes before, equal to, or after b.
  function sortByDistance(list) {
    return [...list].sort((a, b) => {
      const distA = gameDistance(a)
      const distB = gameDistance(b)
      if (distA === null) return 1 // a has no distance → put it after b
      if (distB === null) return -1 // b has no distance → put it after a
      return distA - distB // both known → the closer one comes first
    })
  }

  if (loading) {
    return (
      <div className="max-w-content mx-auto px-6 py-16">
        <p className="text-ink-muted">Loading your games…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-content mx-auto px-6 py-16">
        <p className="text-loss">{error}</p>
      </div>
    )
  }

  // Split the games into the three groups the page shows.
  const openGames = games.filter((game) => game.status === 'Open')
  // Live and upcoming games are sorted nearest-first using the user's location.
  const liveGames = sortByDistance(openGames.filter((game) => isLiveNow(game.scheduledAt)))
  const upcomingGames = sortByDistance(openGames.filter((game) => !isLiveNow(game.scheduledAt)))
  const pastGames = games.filter((game) => game.status === 'Finished')
  const inputClasses = "w-full rounded-lg border border-border py-3 pl-12 pr-4 text-ink placeholder:text-ink-muted focus:outline-none focus:border-green"
  const iconClasses = "absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
  // ELO band shown for ELO games: the user's rating ± 100. (Assumption — swap
  // in the real range once the backend defines it.)
  const userElo = user?.elo
  const eloBand = userElo ? `${userElo - 100}–${userElo + 100}` : '—'


  return (
      <div className="max-w-content mx-auto px-6 py-12">
        {/* Header: title + subtitle on the left, "Host a game" on the right. */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold">My Games</h1>
          <p className="text-ink-muted mt-1">Your upcoming and past roundnet games</p>
        </div>
        {/* Placeholder action for now — will open the "Host a game" Modal later. */}
        <button 
        onClick={() => {setIsModalOpen(true)}}
        className="bg-green-dark text-white text-sm font-semibold py-2.5 px-4 rounded-lg hover:opacity-90 cursor-pointer">
          + Host a game
        </button>
      </div>

      {/* Live game(s) — dark green card(s). Hidden if there are none. */}
      {liveGames.length > 0 && (
        <section className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
            Live game
          </p>
          <div className="flex flex-col gap-5">
            {liveGames.map((game) => (
              <MyGameCard
                key={game.id}
                variant="live"
                title={game.spot.name}
                time={formatDayTime(game.scheduledAt)}
                eloRange={eloRange(game)}
                distanceKm={gameDistance(game)}
                players={withYouFlag(game.players, userId)}
                spot={game.spot}
                bringing={bringingText(game)}
                actionLabel={game.isHost ? 'Enter results' : 'Confirm results'}
                onAction={() => setActiveGame(game)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Upcoming game(s) — white card(s). */}
      {upcomingGames.length > 0 && (
        <section className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
            Upcoming game
          </p>
          <div className="flex flex-col gap-5">
            {upcomingGames.map((game) => (
              <MyGameCard
                key={game.id}
                variant="upcoming"
                title={game.spot.name}
                time={formatDayTime(game.scheduledAt)}
                eloRange={eloRange(game)}
                distanceKm={gameDistance(game)}
                players={withYouFlag(game.players, userId)}
                spot={game.spot}
                bringing={bringingText(game)}
                actionLabel="Leave game"
                onAction={() => {}}
              />
            ))}
          </div>
        </section>
      )}

      {/* Past games — 3-column grid of result cards. */}
      {pastGames.length > 0 && (
        <section className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
            Past games
          </p>
          <div className="grid grid-cols-3 gap-5">
            {pastGames.map((game) => (
              <ResultCard key={game.id} {...toResultProps(game, userId)} />
            ))}
          </div>
        </section>
      )}
      <HostGameModal
      open={isModalOpen}
      onClose={() => setIsModalOpen(false)}
      category="New session"
      title="Host a game"
      footer={
        <div className="flex items-center justify-between">
          {/* Left: summary text about the game being created. */}
          <p className="text-sm text-ink-muted">4 players · 1 slot is yours</p>
          {/* Right: cancel (ghost) + create (dark green pill) buttons. */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsModalOpen(false)}
              className="text-sm font-semibold py-2.5 px-6 rounded-full border border-border text-ink hover:bg-[#f1f4f3] cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              className="bg-green-dark text-white text-sm font-semibold py-2.5 px-6 rounded-full hover:opacity-90 cursor-pointer"
            >
              Create game →
            </button>
          </div>
        </div>
      }
      children={
        <form
        className='flex flex-col gap-5'
        onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-bold mb-2">When</label>
            <div className='grid grid-cols-2 gap-3'>
              <div className="relative">
                <Calendar className={iconClasses} size={20} />
                <input
                  type='date'
                  onClick={(e) => e.currentTarget.showPicker?.()}
                  className={`${inputClasses} cursor-pointer`}
                />
              </div>
              <div className="relative">
                <Clock className={iconClasses} size={20} />
                <input
                  type='time'
                  onClick={(e) => e.currentTarget.showPicker?.()}
                  className={`${inputClasses} cursor-pointer`}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold mb-2">Location</label>
            <LocationPicker onChange={setSpot} />
          </div>

          <div>
            {/* Label on the left, a short hint on the right. */}
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-bold">Game Type</label>
              <p className="text-sm text-ink-muted">Casual games don’t impact your ELO</p>
            </div>

            {/* Segmented control: two halves, the active one highlighted.
                type="button" stops these from submitting the form. */}
            <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-border">
              <button
                type="button"
                onClick={() => setGameType('Casual')}
                className={`py-3 font-semibold text-ink ${gameType === 'Casual' ? 'bg-green-soft' : 'bg-white'}`}
              >
                Casual
              </button>
              <button
                type="button"
                onClick={() => setGameType('Elo')}
                className={`border-l border-border py-3 font-semibold text-ink ${gameType === 'Elo' ? 'bg-green-soft' : 'bg-white'}`}
              >
                ELO
              </button>
            </div>

            {/* Range line only matters for ELO games. */}
            {gameType === 'Elo' && (
              <div className="flex items-center justify-between mt-2">
                <p className="text-sm font-bold text-ink">ELO: {eloBand}</p>
                <p className="text-sm text-ink-muted">Automatic range based on your ELO</p>
              </div>
            )}
          </div>

          {/* Two on/off options, each a bordered row with a switch on the right. */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3.5">
              <span className="font-semibold text-ink">I’m bringing a roundnet set</span>
              <Toggle checked={bringingSet} onChange={setBringingSet} />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3.5">
              <span className="flex items-center gap-2 font-semibold text-ink">
                Premium profiles only
                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">★ PRO</span>
              </span>
              <Toggle checked={premiumOnly} onChange={setPremiumOnly} />
            </div>
          </div>

          {/* Share phone number — a plain checkbox. Wrapping it in the <label>
              makes the text clickable too. accent-green-dark colors the tick. */}
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={shareNumber}
              onChange={(e) => setShareNumber(e.target.checked)}
              className="h-5 w-5 rounded accent-green-dark cursor-pointer"
            />
            <span className="text-ink">Share my phone number with other players in the same game</span>
          </label>

        </form>
        
      }
      >
      </HostGameModal>
      {/* Enter/Confirm results modal — shown when a live game's button is clicked. */}
      {activeGame && (
        <EnterResultsModal
          open={true}
          onClose={() => setActiveGame(null)}
          isHost={activeGame.isHost}
          players={activeGame.players}
          subtitle={activeGame.spot?.name}
        />
      )}
      </div>
  )
}
