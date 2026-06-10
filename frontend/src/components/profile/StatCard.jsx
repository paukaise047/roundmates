export default function StatCard({ value, label }) {
  return (
    <div className="relative bg-card border border-border rounded-card flex flex-col gap-[3px] shadow-card" style={{ padding: '14px 14px 16px' }}>
      <span className="font-bold text-green-dark" style={{ fontSize: '22px' }}>{value}</span>
      <span className="font-medium text-ink-muted" style={{ fontSize: '11px' }}>{label}</span>
    </div>
  );
}