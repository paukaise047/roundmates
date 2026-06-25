export default function StatCard({ value, label, tag, isPro }) {
  return (
    <div className="relative bg-card border border-border rounded-card flex flex-col gap-[3px] shadow-card" style={{ padding: '14px 14px 16px' }}>
      <div className="flex gap-1 top-2 right-2 absolute">
        {tag && (
        <span className="text-[9px] font-semibold uppercase tracking-wide text-green-dark bg-green-soft px-1.5 py-0.5 rounded-full">
          {tag}
        </span>
      )}
        {isPro && (
        <span className="text-[9px] font-semibold uppercase tracking-wide text-gold bg-yellow px-1.5 py-0.5 rounded-full">
          ★ Pro
        </span>
        )}
      </div>
      <span className="font-bold text-green-dark" style={{ fontSize: '22px' }}>{value}</span>
      <span className="font-medium text-ink-muted" style={{ fontSize: '11px' }}>{label}</span>
    </div>
  );
}