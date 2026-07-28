import Avatar from '../ui/Avatar'
import { initials, avatarColor } from '../../lib/games'
import { BACKEND_URL } from '../../config'

// Medal + accent ring per rank. Silver/bronze aren't theme tokens yet, so they
// use Tailwind bracket colors (same shades as the list rows).
const STYLES = {
  1: { medal: '🥇', ring: 'ring-1 ring-gold/40' },
  2: { medal: '🥈', ring: 'ring-1 ring-[#c7cfca]' },
  3: { medal: '🥉', ring: 'ring-1 ring-[#e3c6a5]' },
}

// One pillar of the podium. `item` is { entry, rank }; `tier` is the visual
// slot (1 = center/tallest, 2 = left, 3 = right) which controls the height and
// avatar size, while the medal comes from the player's actual rank.
function PodiumCard({ item, tier, meId }) {
  const { entry, rank } = item
  const isMe = !!(meId && String(entry.id) === String(meId))
  const style = STYLES[rank] ?? STYLES[3]

  // The center pillar is taller (more padding) and has a bigger avatar so it
  // reads as first place; grid `items-end` then lifts it above the others.
  const tall = tier === 1
  const avatarSize = tall ? 72 : 56

  // The "me" highlight (green ring + tint) wins over the medal ring.
  const highlight = isMe
    ? 'ring-2 ring-green bg-green-soft/40'
    : style.ring

  return (
    <div
      className={`bg-card border border-border rounded-card shadow-card flex flex-col items-center text-center px-3 ${
        tall ? 'py-6' : 'py-4'
      } ${highlight}`}
    >
      <span className={tall ? 'text-3xl' : 'text-2xl'}>{style.medal}</span>
      <div className="mt-2">
        <Avatar
          src={`${BACKEND_URL}/users/${entry.id}/picture`}
          initials={initials(entry)}
          color={avatarColor(String(entry.id))}
          size={avatarSize}
        />
      </div>
      <p className="font-semibold text-[15px] mt-2 truncate max-w-full">
        {entry.firstName} {entry.lastName}
        {isMe && (
          <span className="ml-1 align-middle text-[10px] font-semibold text-green-dark bg-green-soft border border-green rounded-full px-1.5 py-0.5">
            You
          </span>
        )}
      </p>
      <p className="text-sm text-ink-muted">#{rank}</p>
      <p className={`font-bold mt-1 ${tall ? 'text-xl' : 'text-lg'}`}>{entry.elo}</p>
    </div>
  )
}

// The top-3 podium shown above the rest of the leaderboard. `items` is exactly
// three { entry, rank } objects in leaderboard order (1st, 2nd, 3rd). We render
// them as 2nd–1st–3rd so first place sits in the middle.
export default function Podium({ items, meId }) {
  const [first, second, third] = items
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end">
      <PodiumCard item={second} tier={2} meId={meId} />
      <PodiumCard item={first} tier={1} meId={meId} />
      <PodiumCard item={third} tier={3} meId={meId} />
    </div>
  )
}
