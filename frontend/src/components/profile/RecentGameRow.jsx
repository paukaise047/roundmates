// One row in the "Recent Games" list on the profile page.
// Shows where and when the game was, plus the player's ELO change.
export default function RecentGameRow({ spot, time }) {

  return (
    <div className="flex items-center justify-between bg-card border border-border rounded-card px-4 py-3">
      <div>
        <p className="text-sm font-medium text-ink">{spot}</p>
        <p className="text-xs text-ink-muted mt-0.5">{time}</p>
      </div>
      {/* TODO: replace "XX" with the real ELO change once EloHistory exists. */}
      <span className="text-sm font-bold text-green-dark">
        XX
      </span>
    </div>
  );
}
