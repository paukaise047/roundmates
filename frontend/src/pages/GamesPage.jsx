import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../config'
import { useUser } from '../hooks/useUser'
import { formatDayTime, initials, avatarColor } from '../lib/games'
import MyGameCard from '../components/games/MyGameCard'
import ResultCard from '../components/games/ResultCard'
import EnterResultsModal from '../components/games/enter-results/EnterResultsModal'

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

  // State: the fetched games, a loading flag, and an error message (or null).
  const [games, setGames] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // The game whose modal is currently open, or null if no modal is shown.
  const [activeGame, setActiveGame] = useState(null)

  // Fetch the user's games. Called once on mount and again after the modal
  // closes so the page reflects any status changes (e.g. game finished).
  async function loadGames() {
    try {
      const response = await fetch(`${API_BASE_URL}/api/games/mine`, { credentials: 'include' })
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

  useEffect(() => {
    loadGames()
  }, [])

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
  const liveGames = openGames.filter((game) => isLiveNow(game.scheduledAt))
  const upcomingGames = openGames.filter((game) => !isLiveNow(game.scheduledAt))
  const pastGames = games.filter((game) => game.status === 'Finished')

  return (
      <div className="max-w-content mx-auto px-6 py-12">
        {/* Header: title + subtitle on the left, "Host a game" on the right. */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold">My Games</h1>
          <p className="text-ink-muted mt-1">Your upcoming and past roundnet games</p>
        </div>
        {/* Placeholder action for now — will open the "Host a game" Modal later. */}
        <button className="bg-green-dark text-white text-sm font-semibold py-2.5 px-4 rounded-lg hover:opacity-90 cursor-pointer">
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
                players={withYouFlag(game.players, userId)}
                spot={game.spot}
                bringing={bringingText(game)}
                actionLabel={
                  game.isHost
                    ? game.hasDisputedRounds
                      ? '⚠ Correct disputed results'
                      : 'Enter results'
                    : 'Confirm results'
                }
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
      {/* Enter/Confirm results modal — shown when a live game's button is clicked. */}
      {activeGame && (
        <EnterResultsModal
          open={true}
          onClose={() => { setActiveGame(null); loadGames() }}
          isHost={activeGame.isHost}
          players={activeGame.players}
          subtitle={activeGame.spot?.name}
          gameId={activeGame.id}
        />
      )}
      </div>
  )
}
