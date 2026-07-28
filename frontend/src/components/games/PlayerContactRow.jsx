import Avatar from '../ui/Avatar'
import { initials, avatarColor, pictureUrl } from '../../lib/games'

// One player row in the expanded card's "Players & Contact" list.
// Left side: avatar + name (+ a "Host" badge) + ELO. Right side: email + phone.
// `variant` ('live' = dark card / 'upcoming' = white card) picks the text colors.
// Phone only shows when present — the backend omits `phoneNr` for players who
// didn't agree to share their number, so a missing field simply renders nothing.
export default function PlayerContactRow({ player, variant }) {
  const isLive = variant === 'live'
  const isYou = player.isYou

  // Color of the "You" line: green when it's you, muted otherwise.
  let youColor
  if (isYou) {
    youColor = isLive ? 'text-mint' : 'text-green'
  } else {
    youColor = isLive ? 'text-white/60' : 'text-ink-muted'
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-4 py-3">
      {/* Left: avatar + name/badge + ELO */}
      <div className="flex items-center gap-3">
        <Avatar initials={initials(player)} size={44} color={avatarColor(player.id)} src={pictureUrl(player.id)} />
        <div>
          <div className="flex items-center gap-2">
            <p className={`text-base font-semibold ${isLive ? 'text-white' : 'text-ink'}`}>
              {player.firstName} {player.lastName}
            </p>
            {/* Amber "Host" badge — only for the player hosting the game. */}
            {player.isHost && (
              <span className="text-[11px] font-bold py-0.5 px-2 rounded-md bg-amber-100 text-amber-800">
                Host
              </span>
            )}
          </div>
          <p className={`text-[13px] ${youColor}`}>
            {isYou ? `You · ELO ${player.elo}` : `ELO ${player.elo}`}
          </p>
        </div>
      </div>

      {/* Contact details. On phones this sits on its own line below the name,
          indented (pl-14 = 56px = avatar's 44px + the gap-3) so it lines up
          under the name text, and left-aligned. From sm up it moves back to the
          right of the row. break-words wraps a very long email instead of letting
          it spill past the card edge. */}
      <div className="text-left sm:text-right pl-14 sm:pl-0">
        {player.email && (
          <p className={`text-sm wrap-break-word ${youColor}`}>{player.email}</p>
        )}
        {player.phoneNr && (
          <p className={`text-sm wrap-break-word ${youColor}`}>{player.phoneNr}</p>
        )}
      </div>
    </div>
  )
}
