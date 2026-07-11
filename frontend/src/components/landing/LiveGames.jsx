import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { BACKEND_URL } from '../../config'
import { formatDayTime, initials, avatarColor, pictureUrl } from '../../lib/games'
import { getCurrentLocation } from '../../lib/location'
import { reverseGeocode, forwardGeocode, searchCities } from '../../lib/geocode'
import { setPendingAction } from '../../lib/pendingAction'
import GameCard from './GameCard'
import JoinGameModal from '../games/JoinGameModal'

// Where the section starts before (or without) the visitor's location: Munich.
const DEFAULT_LOCATION = { latitude: 48.137, longitude: 11.575, label: 'München' }

// Roundnet is played 2 vs 2, so a game holds 4 players.
const MAX_PLAYERS = 4

// Shape one backend game into the props GameCard expects. Same idea as the
// Discover page's toCardProps, but here every player also gets a `src` (their
// profile-picture URL) because the landing page shows blurred photos.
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
      // The picture endpoint is public; Avatar blurs it on the landing page.
      src: `${BACKEND_URL}/users/${player.id}/picture`,
    })),
    bringing: carrier ? `${carrier.firstName} is bringing the set` : null,
    // Every game has a host, but guard with a fallback just in case.
    // Landing page shows only the host's first name (privacy / cleaner cards).
    host: host
      ? { initials: initials(host), name: host.firstName, src: pictureUrl(host.id) }
      : { initials: '?', name: 'Unknown host' },
  }
}

function LiveGames() {
  // PLACEHOLDER faint grid pattern behind the section: two thin line gradients
  // tiled every 40px. Kept inline because the repeating grid is hard to read as
  // Tailwind classes; the section's base color stays the bg-green-soft class.
  const gridPattern = {
    backgroundImage:
      'linear-gradient(rgba(29, 68, 54, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(29, 68, 54, 0.05) 1px, transparent 1px)',
    backgroundSize: '40px 40px',
  }

  // State: the fetched live games, a loading flag, and an error message (or null).
  const [games, setGames] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // The game whose "Join this game" popup is open, or null when none is open.
  // On this public page the popup is a blurred preview — see the modal below.
  const [selectedGame, setSelectedGame] = useState(null)

  // This is the public, logged-out page. A "Join game" click opens a blurred
  // preview popup; confirming it there can't actually join, so it sends the
  // visitor to the login page instead (see the JoinGameModal below).
  const navigate = useNavigate()

  // The location we search around: { latitude, longitude, label }. Starts at
  // Munich, then updates from the browser's geolocation or the city the visitor types.
  const [location, setLocation] = useState(DEFAULT_LOCATION)

  // City-chip editor: whether the input is open, its current text, and the
  // autocomplete suggestions shown under it.
  const [editing, setEditing] = useState(false)
  const [cityInput, setCityInput] = useState('')
  const [suggestions, setSuggestions] = useState([])

  // A handle to the editor box (input + suggestions). We use it to tell whether
  // a click landed inside the editor or outside of it.
  const editorRef = useRef(null)

  // On first render, ask the browser for the visitor's location. If they allow
  // it, turn the coordinates into a city name and search around there. If they
  // block it (or it fails), we silently keep the Munich default. [] = run once.
  useEffect(() => {
    async function loadLocation() {
      try {
        const { latitude, longitude } = await getCurrentLocation()
        const place = await reverseGeocode(longitude, latitude)
        if (place) {
          setLocation({ latitude, longitude, label: place.name })
        }
      } catch {
        // No location available — keep the Munich default.
      }
    }
    loadLocation()
  }, [])

  // Fetch the public live-games list whenever the location changes. No credentials
  // needed — the endpoint is public. We pass the center as lat/lng query params so
  // the backend returns games within 30km of it.
  useEffect(() => {
    async function loadGames() {
      setLoading(true)
      try {
        const response = await fetch(
          `${BACKEND_URL}/games/live?lat=${location.latitude}&lng=${location.longitude}`,
          { credentials: 'include' }
        )
        if (!response.ok) {
          throw new Error('Request failed')
        }
        const data = await response.json()
        setGames(data)
        setError(null)
      } catch {
        setError('Could not load games.')
      } finally {
        setLoading(false)
      }
    }
    loadGames()
  }, [location])

  // While the editor is open, look up suggestions for what the visitor has typed.
  // We wait 250ms after the last keystroke (a "debounce") so we don't fire a
  // request on every letter; clearTimeout cancels the pending one when they keep
  // typing. setSuggestions runs inside the timeout, never directly in the effect.
  useEffect(() => {
    if (!editing) return
    const query = cityInput.trim()
    const timeoutId = setTimeout(async () => {
      if (query.length < 2) {
        setSuggestions([])
        return
      }
      const results = await searchCities(query)
      setSuggestions(results)
    }, 250)
    return () => clearTimeout(timeoutId)
  }, [cityInput, editing])

  // While the editor is open, close it when the visitor clicks anywhere outside
  // it. Because we never change `location` until they apply a city, closing the
  // editor simply leaves the previously-set city in place. We listen on the whole
  // document and check whether the click was inside editorRef; the cleanup
  // removes the listener when the editor closes so it doesn't keep running.
  useEffect(() => {
    if (!editing) return
    function handleClickOutside(event) {
      if (editorRef.current && !editorRef.current.contains(event.target)) {
        setEditing(false)
        setSuggestions([])
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [editing])

  // Open the city editor with an empty box (placeholder guides what to type).
  function startEditing() {
    setCityInput('')
    setSuggestions([])
    setEditing(true)
  }

  // Switch the search to a chosen suggestion and close the editor.
  function applySuggestion(suggestion) {
    setLocation({
      latitude: suggestion.latitude,
      longitude: suggestion.longitude,
      label: suggestion.name,
    })
    setEditing(false)
    setSuggestions([])
  }

  // A handle to the scrollable carousel row, so the arrow buttons can scroll it.
  const carouselRef = useRef(null)

  // Scroll the carousel by ~80% of its visible width. direction is -1 (left) or
  // +1 (right). `?.` guards in case the row isn't on screen yet. scrollBy with
  // behavior 'smooth' animates instead of jumping.
  function scrollCarousel(direction) {
    const row = carouselRef.current
    if (!row) return
    row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: 'smooth' })
  }

  // Enter picks the first suggestion if the dropdown has any, otherwise it looks
  // up whatever text was typed. Escape cancels. We only react to those two keys.
  async function handleCityKeyDown(event) {
    if (event.key === 'Escape') {
      setEditing(false)
      return
    }
    if (event.key !== 'Enter') return
    if (suggestions.length > 0) {
      applySuggestion(suggestions[0])
      return
    }
    const place = await forwardGeocode(cityInput)
    if (place) {
      setLocation({ latitude: place.latitude, longitude: place.longitude, label: place.name })
    }
    setEditing(false)
  }

  return (
    <section className="bg-green-soft pt-12 pb-14" style={gridPattern}>
      <div className="max-w-content mx-auto px-6">
        <div className="flex items-end justify-between mb-7">
          <div>
            <h2 className="text-2xl sm:text-[34px] font-bold tracking-[-0.5px] flex items-center gap-3.5 flex-wrap">
              Games happening in
              {/* The city chip toggles into a text input. Editing shows the input
                  (Enter applies, Escape cancels); otherwise it's a button you click
                  to edit. autoFocus puts the cursor straight into the input. */}
              {editing ? (
                // relative wrapper so the suggestions dropdown can sit right below.
                <div className="relative" ref={editorRef}>
                  <input
                    type="text"
                    autoFocus
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    onKeyDown={handleCityKeyDown}
                    placeholder="City or postal code"
                    className="text-xl sm:text-[26px] text-ink bg-white border border-green-dark py-1.5 px-4 rounded-[10px] focus:outline-none"
                  />
                  {suggestions.length > 0 && (
                    <ul className="absolute left-0 top-full mt-1 w-72 sm:w-80 max-w-[calc(100vw-2rem)] bg-white border border-border rounded-lg shadow-card z-10 overflow-hidden">
                      {suggestions.map((suggestion, index) => (
                        <li key={suggestion.display + index}>
                          {/* onClick swaps the search to this place. */}
                          <button
                            type="button"
                            onClick={() => applySuggestion(suggestion)}
                            className="block w-full text-left text-[14px] text-ink px-4 py-2 hover:bg-green-soft cursor-pointer"
                          >
                            {suggestion.display}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startEditing}
                  className="text-xl sm:text-[26px] text-white bg-green-dark py-1.5 px-4 rounded-[10px] cursor-pointer"
                >
                  {location.label} ✎
                </button>
              )}
            </h2>
            <p className="text-[15px] text-ink-muted mt-2.5">
              Tap any game to join. Sign up only takes 30 seconds.
            </p>
          </div>

          {/* Prev/next arrows — shown only when there's a carousel to scroll.
              They make it obvious the row scrolls sideways and let you click
              through it. aria-label names them for screen readers. */}
          {!loading && !error && games.length > 0 && (
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollCarousel(-1)}
                aria-label="Scroll left"
                className="flex items-center justify-center w-10 h-10 rounded-full bg-white border border-border text-green-dark hover:bg-green-soft cursor-pointer"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel(1)}
                aria-label="Scroll right"
                className="flex items-center justify-center w-10 h-10 rounded-full bg-white border border-border text-green-dark hover:bg-green-soft cursor-pointer"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          )}
        </div>

        {/* Four states so the public page never looks broken: loading, error,
            an empty state (with a host CTA), or the carousel of games. */}
        {loading ? (
          <p className="text-[15px] text-ink-muted">Loading games…</p>
        ) : error ? (
          <p className="text-[15px] text-ink-muted">Could not load games.</p>
        ) : games.length === 0 ? (
          <div>
            <p className="text-[15px] text-ink-muted">
              No games here yet — be the first one to start one.
            </p>
            {/* Hosting needs an account, so this sends visitors to sign up.
                We remember the "host" intent first so that, after they finish
                signing up, Discover opens the Host popup for them. */}
            <button
              type="button"
              onClick={() => {
                setPendingAction({ type: 'host' })
                navigate('/create-account')
              }}
              className="inline-block mt-4 bg-green-dark text-white text-sm font-semibold py-2.5 px-4 rounded-lg hover:opacity-90 cursor-pointer"
            >
              + Host a game
            </button>
          </div>
        ) : (
          // Horizontal carousel: `overflow-x-auto` lets the row scroll sideways,
          // and `shrink-0` on each card stops them from squeezing to fit, so they
          // overflow to the right instead. snap-x makes the scroll settle on cards.
          <div
            ref={carouselRef}
            className="flex gap-5 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
          >
            {games.map((game) => {
              const card = toCardProps(game)
              return (
                // ~40% of the row (minus a gap's worth) so about two-and-a-half
                // cards show at once — the half-card hints there's more to scroll.
                // min-w stops them getting too narrow on small screens.
                <div key={card.id} className="snap-start shrink-0 w-[calc(40%-1rem)] min-w-[300px]">
                  <GameCard
                    {...card}
                    blurPlayers={true}
                    // Open the blurred preview popup for this game. `game` is the
                    // raw backend object, which is the shape JoinGameModal wants.
                    onJoin={() => setSelectedGame(game)}
                  />
                </div>
              )
            })}
          </div>
        )}

        {/* The "Join this game" popup, shown as a blurred preview. This is the
            public, logged-out page, so blurPlayers stays true and the Join
            button doesn't really join: onJoin remembers which game they wanted
            and sends them to log in. After login, Discover re-opens this popup. */}
        <JoinGameModal
          open={selectedGame !== null}
          game={selectedGame}
          blurPlayers={true}
          onClose={() => setSelectedGame(null)}
          onJoin={() => {
            setPendingAction({ type: 'join', gameId: selectedGame.id })
            navigate('/login')
          }}
        />
      </div>
    </section>
  )
}

export default LiveGames
