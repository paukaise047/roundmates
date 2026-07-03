export default function StatCard({ value, label, isPro, info, onInfoClick }) {
  return (
    <div className="relative bg-card border border-border rounded-card flex flex-col gap-[3px] shadow-card" style={{ padding: '14px 14px 16px' }}>
      <div className="flex gap-1 top-2 right-2 absolute">
        {isPro && (
        <span className="text-[9px] font-semibold uppercase tracking-wide text-gold bg-yellow px-1.5 py-0.5 rounded-full">
          ★ Pro
        </span>
        )}
      </div>
      <span className="font-bold text-green-dark" style={{ fontSize: '22px' }}>{value}</span>
      <span className="font-medium text-ink-muted flex items-center gap-1" style={{ fontSize: '11px' }}>
        {label}
        {info && (onInfoClick ? (
          <button
            type="button"
            onClick={onInfoClick}
            title={info}
            aria-label={info}
            className="cursor-pointer text-ink-muted inline-flex"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
            </svg>
          </button>
        ) : (
          <span title={info} aria-label={info} className="cursor-help text-ink-muted inline-flex">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
            </svg>
          </span>
        ))}
      </span>
    </div>
  );
}