// One row in the "Recent Games" list on the profile page.
// Shows where and when the game was, plus the player's ELO change.
export default function RecentGameRow({ spot, time, eloChange }) {

  return (
    <div className="flex flex-col gap-2 rounded-card border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink">{spot}</p>
        <p className="mt-0.5 text-xs text-ink-muted">{time}</p>
      </div>
      {eloChange != null && (
        <span className={`self-start text-sm font-bold sm:self-auto ${eloChange >= 0 ? 'text-green-dark' : 'text-loss'}`}>
          {eloChange >= 0 ? `+${eloChange} ELO` : `${eloChange} ELO`}
        </span>
      )}
    </div>
  );
}
