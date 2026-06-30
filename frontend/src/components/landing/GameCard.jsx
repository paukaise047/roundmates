import Avatar from '../ui/Avatar'
import { formatDistance } from '../../lib/location'

export default function GameCard({ title, time, eloRange, total, players, bringing, host, distanceKm = null, blurPlayers = false, onJoin, proOnly = false }) {
  const slotsOpen = total - players.length

  const emptySlots = Array.from({ length: slotsOpen }, (_, index) => index)

  return (
    <article className="bg-card border border-border rounded-card overflow-hidden shadow-card flex flex-col h-full">
      <div className="h-1 bg-green" />

      <div className="p-4.5 flex-1">
        <div className="flex justify-between items-start gap-2">
          <div>
            <h3 className="text-base font-semibold">{title}</h3>
            <p className="text-[13px] text-ink-muted mt-1">{time}</p>
            {/* How far the spot is — only when we have the user's location.
                distanceKm is null until then, so we check for a real number first. */}
            {distanceKm !== null && (
              <p className="text-[13px] font-medium text-green-dark mt-0.5">
                {formatDistance(distanceKm)}
              </p>
            )}
          </div>
          {/* Top-right chips, stacked: the "Pro only" badge (when the host made
              this a Premium-only game) and the ELO range (Elo games only). */}
          {(proOnly || eloRange) && (
            <div className="flex flex-col items-end gap-1 shrink-0">
              {proOnly && (
                <span className="text-xs font-bold text-gold bg-yellow py-1 px-2.25 rounded-full whitespace-nowrap">
                  ★ Pro only
                </span>
              )}
              {eloRange && (
                <span className="text-xs font-medium text-green-dark bg-green-soft py-1 px-2.25 rounded-full whitespace-nowrap">
                  ELO {eloRange}
                </span>
              )}
            </div>
          )}
        </div>

        <p className="text-[13px] text-ink-muted mt-4">
          Players ({players.length}/{total})
        </p>

        {/* -space-x-2 pulls each avatar/slot 8px over the previous one (the stacked look). */}
        <div className="flex items-center mt-2.5 -space-x-2">
          {players.map((player) => (
            <Avatar
              key={player.id ?? player.initials}
              initials={player.initials}
              color={player.color}
              src={player.src}
              blur={blurPlayers}
            />
          ))}

          {emptySlots.map((index) => (
            <span
              key={index}
              className="w-9 h-9 rounded-full border-2 border-dashed border-border bg-page text-ink-muted inline-flex items-center justify-center text-base"
            >
              +
            </span>
          ))}

          <span className="ml-3 text-[13px] font-medium text-green-dark">
            {slotsOpen} slot{slotsOpen === 1 ? '' : 's'} open
          </span>
        </div>

        {/* Either someone brings the set (green) or it's still needed (yellow).
            Same size classes either way so the card height doesn't shift. */}
        {bringing ? (
          <span className="inline-block mt-4 text-xs text-green-dark bg-green-soft py-1.25 px-2.5 rounded-md">
            ✓ {bringing}
          </span>
        ) : (
          <span className="inline-block mt-4 text-xs text-amber-700 bg-amber-100 py-1.25 px-2.5 rounded-md">
            ✗ Set is still needed
          </span>
        )}
      </div>

      <div className="border-t border-border py-3.25 px-4.5 flex items-center justify-between">
        <div className="flex items-center gap-2.25">
          <Avatar initials={host.initials} size={30} color="var(--color-green-dark)" src={host.src} blur={blurPlayers} />
          <span className="text-[13px] text-ink-muted">{host.name}</span>
        </div>
        {/* When the page passes an onJoin handler (e.g. Discover opens the Join
            modal), this is a real button. Without one (e.g. the landing-page
            preview card) it's a non-clickable span that just looks like the
            button, so the preview is purely visual. */}
        {onJoin ? (
          <button
            type="button"
            onClick={onJoin}
            className="text-sm font-medium text-white bg-green-dark py-2 px-4 rounded-lg hover:bg-green cursor-pointer"
          >
            Join game
          </button>
        ) : (
          <span className="text-sm font-medium text-white bg-green-dark py-2 px-4 rounded-lg">
            Join game
          </span>
        )}
      </div>
    </article>
  )
}
