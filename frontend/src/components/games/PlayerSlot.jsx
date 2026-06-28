import Avatar from '../ui/Avatar'
import { initials, avatarColor } from '../../lib/games'
import { API_BASE_URL } from '../../config'

// One player inside a featured game card: avatar + name + ELO.
// `variant` ('live' = dark card / 'upcoming' = white card) picks the text colors.
// `player.isYou` highlights the logged-in user (green "You · ELO …" line).
export default function PlayerSlot({ player, variant }) {
  const isLive = variant === 'live'
  const isYou = player.isYou

  // Choose the color of the ELO line. Split out of the JSX so it stays readable
  // instead of being a nested ternary.
  let eloColor
  if (isYou) {
    eloColor = isLive ? 'text-mint' : 'text-green'
  } else {
    eloColor = isLive ? 'text-white/60' : 'text-ink-muted'
  }

  return (
    <div className="flex items-center gap-2.5">
      <Avatar
        initials={initials(player)}
        size={40}
        color={avatarColor(player.id)}
        src={`${API_BASE_URL}/api/users/${player.id}/picture`}
      />
      <div>
        <p className={`text-sm font-medium ${isLive ? 'text-white' : 'text-ink'}`}>
          {player.firstName} {player.lastName}
        </p>
        <p className={`text-[13px] ${eloColor}`}>
          {isYou ? `You · ELO ${player.elo}` : `ELO ${player.elo}`}
        </p>
      </div>
    </div>
  )
}
