import Avatar from "../ui/Avatar";
import { initials, avatarColor } from "../../lib/games";
import { BACKEND_URL } from "../../config";

// Look-and-feel for the top three ranks. medal is the emoji, badge styles the
// rank circle, ring is a soft accent border on the whole card so the podium
// rows stand out. Ranks 4+ fall back to the neutral styling below.
// Silver/bronze aren't theme tokens yet, so they use Tailwind bracket colors.
const PODIUM = {
  1: { medal: "🥇", badge: "bg-yellow text-gold", ring: "ring-1 ring-gold/30" },
  2: {
    medal: "🥈",
    badge: "bg-[#eef1f0] text-[#5b6b64]",
    ring: "ring-1 ring-[#c7cfca]",
  },
  3: {
    medal: "🥉",
    badge: "bg-[#f6e7d7] text-[#8a5a2b]",
    ring: "ring-1 ring-[#e3c6a5]",
  },
};

// Arrow + count for how the player moved on the leaderboard this month:
// ▲ green = moved up, ▼ red = moved down, — grey = no change. Math.abs() drops
// the minus sign so a drop shows "▼ 1", not "▼ -1". title gives a tooltip too.
function RankArrow({ change }) {
  if (change > 0)
    return (
      <span className="text-green" title="Moved up">
        ▲ {change}
      </span>
    );
  if (change < 0)
    return (
      <span className="text-loss" title="Moved down">
        ▼ {Math.abs(change)}
      </span>
    );
  return (
    <span className="text-ink-muted" title="No change">
      —
    </span>
  );
}

// One row in the leaderboard. Takes an entry (from GET /leaderboard) and its
// rank (1-based). Ranks 1-3 get a medal + colored badge; the rest get "#n".
// isMe highlights the logged-in user's own row so they can spot themselves.
export default function LeaderboardRow({ entry, rank, isMe = false }) {
  const podium = PODIUM[rank];
  const name = `${entry.firstName} ${entry.lastName}`;

  // The "me" highlight (green ring + tint) wins over the softer podium ring
  // when both apply, so your own row always stands out the same way.
  const highlight = isMe
    ? "ring-2 ring-green bg-green-soft/40"
    : podium
      ? podium.ring
      : "";

  return (
    <article
      className={`bg-card border border-border rounded-card shadow-card px-5 py-4 flex items-center gap-4 sm:gap-6 ${highlight}`}
    >
      {/* Rank badge: medal for the podium, "#n" otherwise. */}
      <span
        className={`w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-full font-bold text-sm ${
          podium ? podium.badge : "bg-surface text-ink-muted"
        }`}
      >
        {podium ? podium.medal : `#${rank}`}
      </span>

      <Avatar
        src={`${BACKEND_URL}/users/${entry.id}/picture`}
        src={`${BACKEND_URL}/users/${entry.id}/picture`}
        initials={initials(entry)}
        color={avatarColor(String(entry.id))}
        size={podium ? 56 : 48}
      />

      {/* Name fills the leftover space so the arrow + ELO sit on the right.
          The "You" chip only shows on the logged-in user's own row. */}
      <p className="font-semibold text-[17px] truncate flex-1 min-w-0">
        {name}
        {isMe && (
          <span className="ml-2 align-middle text-xs font-semibold text-green-dark bg-green-soft border border-green rounded-full px-2 py-0.5">
            You
          </span>
        )}
      </p>

      {/* Movement this month, then the ELO — each with a small label above it. */}
      <div className="w-14 text-right shrink-0">
        <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
          Change
        </p>
        <p className="font-semibold text-[15px]">
          <RankArrow change={entry.rankChange} />
        </p>
      </div>
      <div className="w-16 text-right shrink-0">
        <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
          ELO
        </p>
        <p className="font-bold text-[17px]">{entry.elo}</p>
      </div>
    </article>
  );
}
