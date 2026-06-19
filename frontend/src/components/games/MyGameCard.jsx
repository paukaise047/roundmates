import { useState } from 'react'
import { ChevronDown, ChevronUp, MapPin } from 'lucide-react'
import PlayerSlot from './PlayerSlot'
import PlayerContactRow from './PlayerContactRow'
import { formatDistance } from '../../lib/location'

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
}) {
  const isLive = variant === 'live'

  // Whether the detail section (contacts + spot location) is open.
  const [expanded, setExpanded] = useState(false)

  // Empty seats left to fill (e.g. 4 max − 3 joined = 1 open slot).
  const openSlots = MAX_PLAYERS - players.length

  // Build a throwaway array like [0, 1, …] so we can render one dashed slot
  // per open seat with .map below.
  const emptySlots = Array.from({ length: openSlots }, (_, index) => index)

  return (
    <article
      className={`rounded-2xl overflow-hidden p-7 ${
        isLive
          ? 'bg-green-dark text-white bg-grid-light'
          : 'bg-card text-ink border border-border shadow-card bg-grid'
      }`}
    >
      {/* Top row: time pill on the left, action buttons on the right. */}
      <div className="flex justify-between items-start gap-3">
        <span
          className={`inline-flex items-center gap-2 text-[13px] font-medium py-1 px-3 rounded-full border-2 ${
            isLive ? 'bg-white/12 border-white/20 text-white' : 'bg-amber-50 border-[#854D0E]/20 text-ink'
          }`}
        >
          {/* Small status dot with time text next to it */}
          <span className={`w-2 h-2 rounded-full ${isLive ? 'bg-[#6ECFAA]' : 'bg-[#854D0E]'}`} />
          <span className={isLive ? 'text-[#6ECFAA]' : 'text-[#854D0E]'}>{time}</span>
        </span>

        <div className="flex items-center gap-2">
          <button
            onClick={onAction}
            className={`text-sm font-bold py-2 px-3.5 rounded-lg cursor-pointer ${
              isLive
                ? 'bg-[#FEFCE8] text-[#854D0E] hover:opacity-90'
                : 'bg-white border border-[#E0E0E0] text-ink hover:bg-green-soft'
            }`}
          >
            {actionLabel}
          </button>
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
            {expanded ? 'Show less' : 'Show more'}
          </button>
        </div>
      </div>

      {/* Title + ELO range (range only shown for Elo games). */}
      <h2 className="text-3xl font-bold mt-4">{title}</h2>
      {eloRange && (
        <p className={`text-sm mt-1 ${isLive ? 'text-white/60' : 'text-ink-muted'}`}>
          ELO {eloRange}
        </p>
      )}
      {/* How far the spot is from the user — only when we have their location.
          distanceKm is null until then, so we check for a real number first. */}
      {distanceKm !== null && (
        <p className={`text-sm mt-1 ${isLive ? 'text-white/60' : 'text-ink-muted'}`}>
          {formatDistance(distanceKm)}
        </p>
      )}

      {/* Collapsed: compact player row + one dashed slot per open seat. */}
      {!expanded && (
        <div className="flex items-center flex-wrap gap-x-8 gap-y-4 mt-6">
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
        <div className="grid grid-cols-2 gap-x-12 mt-8">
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
            {/* Placeholder for the real map (to be wired later). */}
            <div
              className={`rounded-xl h-48 flex items-center justify-center ${
                isLive ? 'bg-white/10' : 'bg-green-soft'
              }`}
            >
              <MapPin size={32} className={isLive ? 'text-white/60' : 'text-green-dark'} />
            </div>
            <p className={`text-base font-semibold mt-3 ${isLive ? 'text-white' : 'text-ink'}`}>
              {spot.name}
            </p>
            <p className={`text-sm ${isLive ? 'text-white/60' : 'text-ink-muted'}`}>
              {spot.address}
            </p>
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
