import Avatar from '../ui/Avatar'

// One past-match result card. `result` is 'win', 'loss', or missing.
// When the result/score/ELO change aren't available yet (the backend doesn't
// send them for past games), we show neutral placeholders instead of faking a
// win or loss.
export default function ResultCard({ place, datetime, scoreA, scoreB, result, opponents, names, eloDelta }) {
  const hasResult = result === 'win' || result === 'loss'
  const win = result === 'win'

  // Top bar color: green for a win, red for a loss, grey when unknown.
  let barColor = 'bg-border'
  if (hasResult) {
    barColor = win ? 'bg-green-dark' : 'bg-loss'
  }

  // ELO delta color matches the result, or stays muted when unknown.
  let deltaColor = 'text-ink-muted'
  if (hasResult) {
    deltaColor = win ? 'text-green-dark' : 'text-loss'
  }

  return (
    <article className="flex-1 bg-card border border-border rounded-card overflow-hidden shadow-card">
      {/* Top bar: green for a win, red for a loss, grey when unknown. */}
      <div className={`h-1 ${barColor}`} />

      <div className="p-4.5">
        <div className="flex justify-between items-start gap-2">
          <div>
            <h3 className="font-semibold">{place}</h3>
            <p className="text-[13px] text-ink-muted mt-1">{datetime}</p>
          </div>
          {/* Win/Loss badge only when we actually know the result. */}
          {hasResult && (
            <span
              className={`text-xs font-medium py-1 px-2.5 rounded-full border ${
                win ? 'text-green-dark border-green-dark' : 'text-loss border-loss'
              }`}
            >
              {win ? 'Win' : 'Loss'}
            </span>
          )}
        </div>

        {/* ?? falls back to "–" when a score is missing (null/undefined). */}
        <p className="mt-3 text-2xl font-bold">
          {scoreA ?? '–'} <span className="text-sm font-medium text-ink-muted">vs</span> {scoreB ?? '–'}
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
                src={opponent.src}
              />
            ))}
          </div>
          <span className="text-[13px] text-ink-muted">vs {names}</span>
        </div>
      </div>

      <div className="border-t border-border py-3 px-4.5">
        <span className={`text-sm font-semibold ${deltaColor}`}>
          {eloDelta ?? 'ELO —'}
        </span>
      </div>
    </article>
  )
}
