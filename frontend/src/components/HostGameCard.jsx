// Marketing mock of the "Host a game" form. Everything here is static (no inputs,
// no handlers) — it only shows what creating a session looks like.
// Icons use plain emoji to stay asset-free; swap for real icons later if wanted.
export default function HostGameCard() {
  return (
    <article className="w-full max-w-md bg-card rounded-card overflow-hidden shadow-card">
      {/* Header: small label + title, with a decorative close button. */}
      <div className="flex items-start justify-between p-5 border-b border-border">
        <div>
          <p className="text-xs font-semibold tracking-wide text-green uppercase">
            New session
          </p>
          <h3 className="text-xl font-bold mt-1">Host a game</h3>
        </div>
        <span className="w-8 h-8 inline-flex items-center justify-center rounded-full border border-border text-ink-muted">
          ✕
        </span>
      </div>

      <div className="p-5">
        <p className="text-[13px] font-medium mb-2">When</p>
        <div className="flex gap-3">
          <div className="flex-1 flex items-center gap-2 border border-border rounded-lg py-2.5 px-3 text-sm">
            📅 05/15/2026
          </div>
          <div className="flex-1 flex items-center gap-2 border border-border rounded-lg py-2.5 px-3 text-sm">
            🕐 17:00
          </div>
        </div>

        <p className="text-[13px] font-medium mt-4 mb-2">Location</p>
        <div className="flex items-center gap-2 border border-border rounded-lg py-2.5 px-3 text-sm">
          📍 Englischer Garten
        </div>

        {/* Faux map: a grid panel with a centered pin and an attribution caption.
            A real map needs a map library + API key, which we don't add here. */}
        <div className="relative mt-3 h-28 rounded-lg bg-green-soft bg-grid flex items-center justify-center text-3xl">
          📍
          <span className="absolute bottom-1 right-2 text-[10px] text-ink-muted">
            © Mapbox · OSM
          </span>
        </div>
      </div>
    </article>
  )
}
