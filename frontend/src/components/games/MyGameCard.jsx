import { useState } from 'react'
// react-map-gl v8 splits its engines: the Mapbox map lives under /mapbox.
// NavigationControl is the small +/− zoom button box.
import Map, { NavigationControl } from 'react-map-gl/mapbox'
// The map's own stylesheet — without it the tiles render broken.
import 'mapbox-gl/dist/mapbox-gl.css'
import { ChevronDown, ChevronUp, MapPin, ExternalLink } from 'lucide-react'
import PlayerSlot from './PlayerSlot'
import PlayerContactRow from './PlayerContactRow'
import { formatDistance, googleMapsUrl } from '../../lib/location'
import { MAPBOX_TOKEN } from '../../config'

// Roundnet is played 2 vs 2, so a game holds 4 players.
const MAX_PLAYERS = 4

// One featured game card, used for both the live and the upcoming game.
// `variant` is 'live' (dark green card) or 'upcoming' (white card).
// The main button's text and click handler come in as props (`actionLabel`,
// `onAction`) so the page decides what each card does, e.g. "Enter results"
// for a live game vs "Leave game" for an upcoming one.
export default function MyGameCard({
  variant,
  title,
  time,
  eloRange,
  distanceKm = null,
  players,
  spot,
  bringing,
  actionLabel,
  onAction,
  // DEMO ONLY: when set, renders a small "DEMO" button that advances this game
  // past its review window. Left undefined on cards where there's nothing to advance.
  onDemoAdvance,
}) {
  const isLive = variant === 'live'

  // Whether the detail section (contacts + spot location) is open.
  const [expanded, setExpanded] = useState(false)

  // Empty seats left to fill (e.g. 4 max − 3 joined = 1 open slot).
  const openSlots = MAX_PLAYERS - players.length

  // Build a throwaway array like [0, 1, …] so we can render one dashed slot
  // per open seat with .map below.
  const emptySlots = Array.from({ length: openSlots }, (_, index) => index)

  // Does the spot carry real coordinates? We guard so a malformed spot never
  // centers the map on `undefined` and breaks it — same check JoinGameModal uses.
  const hasCoords =
    spot && typeof spot.latitude === 'number' && typeof spot.longitude === 'number'

  // The game type, shown as a tag next to the time. `eloRange` is a string only
  // for Elo games (null for Casual), so its presence tells the two apart.
  const isElo = Boolean(eloRange)
  const tagLabel = isElo ? `ELO ${eloRange}` : 'Casual'
  // Tag colors follow the time pill's "light bg + accent border + accent text"
  // pattern: green for ranked (Elo), neutral grey for casual, and translucent
  // white on the dark "live" card.
  let tagClasses
  if (isLive) {
    tagClasses = `bg-white/12 border-white/20 ${isElo ? 'text-mint' : 'text-white/70'}`
  } else if (isElo) {
    tagClasses = 'bg-green-soft border-green-dark/20 text-green-dark'
  } else {
    tagClasses = 'bg-surface border-ink-muted/20 text-ink-muted'
  }

  return (
    <article
      className={`rounded-2xl overflow-hidden p-4 sm:p-7 ${
        isLive
          ? 'bg-green-dark text-white bg-grid-light'
          : 'bg-card text-ink border border-border shadow-card bg-grid'
      }`}
    >
      {/* Top row: time + game-type tags on the left, action buttons on the right.
          On phones (below sm) we stack into a column so the buttons drop to their
          own line under the tags instead of getting crushed next to them. */}
      <div className="flex flex-col sm:flex-row sm:justify-between items-start gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-2 text-[13px] font-medium py-1 px-3 rounded-full border-2 ${
              isLive ? 'bg-white/12 border-white/20 text-white' : 'bg-amber-50 border-amber-800/20 text-ink'
            }`}
          >
            {/* Small status dot with time text next to it. #6ECFAA is a one-off
                mint accent only used on the dark live card, so it stays a literal. */}
            <span className={`w-2 h-2 rounded-full ${isLive ? 'bg-[#6ECFAA]' : 'bg-amber-800'}`} />
            <span className={isLive ? 'text-[#6ECFAA]' : 'text-amber-800'}>{time}</span>
          </span>

          {/* Game-type tag: "ELO 950–1250" for ranked games, "Casual" otherwise. */}
          <span className={`inline-flex items-center text-[13px] font-medium py-1 px-3 rounded-full border-2 ${tagClasses}`}>
            {tagLabel}
          </span>
        </div>

        {/* On phones this button cluster sits under the tags, left-aligned — the
            parent column aligns its children to the left by default, so nothing
            extra is needed. flex-wrap lets a button drop to a second line if both
            don't fit. From sm up the parent's justify-between moves it back
            to the right of the top row. */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={onAction}
            className={`text-sm font-bold py-2 px-3.5 rounded-lg cursor-pointer ${
              isLive
                ? 'bg-amber-50 text-amber-800 hover:opacity-90'
                : 'bg-white border border-border text-ink hover:bg-green-soft'
            }`}
          >
            {actionLabel}
          </button>
          {/* DEMO ONLY: skip the review-window wait for this game.
              active:bg-amber-300 darkens the button while it's being pressed, so
              you get a clear "it was clicked" flash. transition-colors animates it. */}
          {onDemoAdvance && (
            <button
              onClick={onDemoAdvance}
              className="text-sm font-bold py-2 px-3.5 rounded-lg cursor-pointer bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200 active:bg-amber-300 transition-colors"
            >
              DEMO
            </button>
          )}
          {/* Toggles the detail section below (contacts + spot location). */}
          <button
            onClick={() => setExpanded(!expanded)}
            className={`inline-flex items-center gap-1 text-sm font-bold py-2 px-3.5 rounded-lg cursor-pointer ${
              isLive
                ? 'bg-white border border-white/30 text-green-dark hover:opacity-90'
                : 'bg-green-dark text-white hover:opacity-90'
            }`}
          >
            {expanded ? (
              <ChevronUp size={16} strokeWidth={2.75} />
            ) : (
              <ChevronDown size={16} strokeWidth={2.75} />
            )}
            {/* Chevron alone carries the meaning on phones; text returns from sm up. */}
            <span className="hidden sm:inline">{expanded ? 'Show less' : 'Show more'}</span>
          </button>
        </div>
      </div>

      {/* Title. Game type (Elo range or Casual) is shown as a tag up top. */}
      <h2 className="text-3xl font-bold mt-4">{title}</h2>
      {/* How far the spot is from the user — only when we have their location.
          distanceKm is null until then, so we check for a real number first. */}
      {distanceKm !== null && (
        <p className={`text-sm mt-1 ${isLive ? 'text-white/60' : 'text-ink-muted'}`}>
          {formatDistance(distanceKm)}
        </p>
      )}

      {/* Collapsed: compact player list + one dashed slot per open seat. On phones
          we stack them one per row (flex-col); from sm up they flow in a wrapping
          row as before. */}
      {!expanded && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:flex-wrap gap-x-8 gap-y-4 mt-6">
          {players.map((player) => (
            <PlayerSlot key={player.id} player={player} variant={variant} />
          ))}

          {emptySlots.map((index) => (
            <div key={index} className="flex items-center gap-2.5">
              <span
                className={`w-9 h-9 rounded-full border-2 border-dashed inline-flex items-center justify-center ${
                  isLive ? 'border-white/30 text-white/60' : 'border-border text-ink-muted'
                }`}
              >
                +
              </span>
              <div>
                <p className={`text-sm font-medium ${isLive ? 'text-white' : 'text-ink'}`}>
                  Slot open
                </p>
                <p className={`text-[13px] ${isLive ? 'text-white/60' : 'text-ink-muted'}`}>
                  Waiting…
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Expanded: two columns — players & contact on the left, spot on the right. */}
      {expanded && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-6 mt-8">
          {/* Left column: contact list. */}
          <div>
            <p
              className={`text-xs font-semibold uppercase tracking-wider mb-2 ${
                isLive ? 'text-white/50' : 'text-ink-muted'
              }`}
            >
              Players &amp; Contact
            </p>
            <div>
              {players.map((player) => (
                <PlayerContactRow key={player.id} player={player} variant={variant} />
              ))}
            </div>
          </div>

          {/* Right column: spot location. */}
          <div>
            <p
              className={`text-xs font-semibold uppercase tracking-wider mb-2 ${
                isLive ? 'text-white/50' : 'text-ink-muted'
              }`}
            >
              Spot location
            </p>
            {/* Map centered on the spot. The user can zoom with the buttons but
                can't move it: panning, rotating, scroll-zoom and double-click-zoom
                are all off, so zooming (which keeps the centre fixed) is the only
                interaction, and the pin below stays over the spot. */}
            {hasCoords ? (
              <div className="relative h-48 overflow-hidden rounded-xl border border-border bg-green-soft">
                <Map
                  mapboxAccessToken={MAPBOX_TOKEN}
                  initialViewState={{
                    longitude: spot.longitude,
                    latitude: spot.latitude,
                    zoom: 13,
                  }}
                  dragPan={false}
                  dragRotate={false}
                  scrollZoom={false}
                  doubleClickZoom={false}
                  touchZoomRotate={false}
                  // The map can't be panned, so show the normal arrow cursor
                  // instead of Mapbox's default "grab" hand. `cursor` is a
                  // react-map-gl prop that sets the canvas cursor; the zoom
                  // buttons keep their own.
                  cursor="default"
                  mapStyle="mapbox://styles/mapbox/streets-v12"
                  style={{ width: '100%', height: '100%' }}
                >
                  {/* The +/− zoom buttons, top-right. showCompass={false} hides the
                      rotate compass since we don't allow rotating. */}
                  <NavigationControl position="top-right" showCompass={false} />
                </Map>
                {/* Fixed centre pin marking the spot. pointer-events-none so it
                    never steals clicks; -translate-y-full puts the tip on the
                    centre point. */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full pointer-events-none">
                  <MapPin size={40} fill="currentColor" stroke="none" className="text-green-dark drop-shadow-md" />
                  <span className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-white" />
                </div>
              </div>
            ) : (
              // No coordinates: keep the simple placeholder so the card never breaks.
              <div
                className={`rounded-xl h-48 flex items-center justify-center ${
                  isLive ? 'bg-white/10' : 'bg-green-soft'
                }`}
              >
                <MapPin size={32} className={isLive ? 'text-white/60' : 'text-green-dark'} />
              </div>
            )}
            {/* Spot name + address on the left, an "Open in Google Maps" link on
                the right. items-end lines the button up with the bottom of the
                address; the link only shows when we actually have coordinates. */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mt-3">
              <div>
                <p className={`text-base font-semibold ${isLive ? 'text-white' : 'text-ink'}`}>
                  {spot.name}
                </p>
                <p className={`text-sm ${isLive ? 'text-white/60' : 'text-ink-muted'}`}>
                  {spot.address}
                </p>
              </div>
              {hasCoords && (
                <a
                  href={googleMapsUrl(spot)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`shrink-0 inline-flex items-center gap-1.5 text-sm font-bold py-2 px-3.5 rounded-lg cursor-pointer ${
                    isLive
                      ? 'bg-white/12 border border-white/20 text-white hover:bg-white/20'
                      : 'bg-white border border-border text-ink hover:bg-green-soft'
                  }`}
                >
                  <ExternalLink size={16} strokeWidth={2.75} />
                  Open in Google Maps
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* "✓ … is bringing the set" — only if someone is bringing it. */}
      {bringing && (
        <span
          className={`inline-flex items-center gap-2 mt-6 text-[13px] py-1.5 px-3 rounded-md ${
            isLive ? 'bg-white/10 text-white' : 'bg-green-soft text-green-dark'
          }`}
        >
          ✓ {bringing}
        </span>
      )}
    </article>
  )
}
