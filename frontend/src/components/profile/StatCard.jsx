export default function StatCard({ value, label, tag }) {
  return (
    <div className="relative bg-card border border-border rounded-card flex flex-col gap-[3px] shadow-card" style={{ padding: '14px 14px 16px' }}>
      {tag && (
        <span className="absolute top-2 right-2 text-[9px] font-semibold uppercase tracking-wide text-green-dark bg-green-soft px-1.5 py-0.5 rounded">
          {tag}
        </span>
      )}
      <span className="font-bold text-green-dark" style={{ fontSize: '22px' }}>{value}</span>
      <span className="font-medium text-ink-muted" style={{ fontSize: '11px' }}>{label}</span>
    </div>
  );
}