// A row of headline numbers. `stats` is [{ label, value, note }].
export default function StatStrip({ stats, loading = false }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4" aria-busy={loading}>
      {stats.map(({ label, value, note }) => (
        <div key={label} className="flex flex-col bg-panel px-5 py-4">
          <dt className="text-sm text-ink-soft">{label}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">
            {loading ? <span className="block h-8 w-16 rounded bg-sunken motion-safe:animate-pulse" /> : value}
          </dd>
          {note && !loading && <dd className="mt-1 text-sm text-ink-faint">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}
