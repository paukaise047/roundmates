import Avatar from './Avatar'

// One past-match result card. Reused for both the Win and the Loss example.
// `result` is 'win' or 'loss' and decides the colors (green vs the loss red).
export default function ResultCard({ place, datetime, scoreA, scoreB, result, opponents, names, eloDelta }) {
  const win = result === 'win'

  return (
    <article className="flex-1 bg-card border border-border rounded-card overflow-hidden shadow-card">
      {/* Top bar: green for a win, red for a loss. */}
      <div className={`h-1 ${win ? 'bg-green-dark' : 'bg-loss'}`} />

      <div className="p-4.5">
        <div className="flex justify-between items-start gap-2">
          <div>
            <h3 className="font-semibold">{place}</h3>
            <p className="text-[13px] text-ink-muted mt-1">{datetime}</p>
          </div>
          <span
            className={`text-xs font-medium py-1 px-2.5 rounded-full border ${
              win ? 'text-green-dark border-green-dark' : 'text-loss border-loss'
            }`}
          >
            {win ? 'Win' : 'Loss'}
          </span>
        </div>

        <p className="mt-3 text-2xl font-bold">
          {scoreA} <span className="text-sm font-medium text-ink-muted">vs</span> {scoreB}
        </p>

        <div className="flex items-center gap-2.5 mt-3">
          {/* -space-x-2 stacks the two opponent avatars slightly over each other. */}
          <div className="flex -space-x-2">
            {opponents.map((opponent) => (
              <Avatar
                key={opponent.initials}
                initials={opponent.initials}
                size={28}
                color={opponent.color}
              />
            ))}
          </div>
          <span className="text-[13px] text-ink-muted">vs {names}</span>
        </div>
      </div>

      <div className="border-t border-border py-3 px-4.5">
        <span className={`text-sm font-semibold ${win ? 'text-green-dark' : 'text-loss'}`}>
          {eloDelta}
        </span>
      </div>
    </article>
  )
}
