export default function RecentGameRow() {

  return (
    <div className="flex items-center justify-between bg-card border border-border rounded-card px-4 py-3">
      <div>
        <p className="text-sm font-medium text-ink">Spot</p>
        <p className="text-xs text-ink-muted mt-0.5">Time</p>
      </div>
      <span className="text-sm font-bold text-green-dark">
        Delta
      </span>
    </div>
  );
}
