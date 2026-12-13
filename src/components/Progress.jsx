export default function Progress({ sync }) {
  if (!sync) return null;
  const pct = sync.total ? Math.round(100 * sync.done / sync.total) : 0;
  return (
    <div className="progress">
      <div className="bar"><div style={{ width: `${pct}%` }} /></div>
      <span>{sync.label} · {sync.done}/{sync.total}</span>
    </div>
  );
}
