import { Calendar, Clock, MapPin } from 'lucide-react'
import { MAPBOX_TOKEN } from '../../config'

// A real, non-interactive map "screenshot" from the Mapbox Static Images API.
// That endpoint returns a plain PNG of the map for a given centre, so we can
// drop it straight into an <img> — no map library, no panning, no token wiring
// beyond the URL. Format: .../static/<marker>/<lon>,<lat>,<zoom>/<width>x<height>.
// Centre + marker sit on the Englischer Garten in Munich; 1d4436 is green-dark
// (the marker colour, hex without the #); @2x makes it sharp on retina screens.
const MAP_IMAGE = `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-l+1d4436(11.5983,48.1642)/11.5983,48.1642,13.5/560x240@2x?access_token=${MAPBOX_TOKEN}`

// Marketing mock of the real "Host a game" modal (components/games/HostGameModal).
// It mirrors that modal's look — green category label, title, round close button,
// the When/Location/Game Type/toggles/share rows, and the grey footer — but it is
// purely a picture: there are no inputs, state, or handlers.
//
// `pointer-events-none` on the outer card means nothing inside reacts to the
// mouse (no clicks, no hover, no text cursor), so the visitor can't interact with
// it. `select-none` stops the text being selected too. That's why we can safely
// reuse the real Toggle component for an identical switch without wiring it up.
export default function HostGameCard() {
  // Shared input-row styling, copied from the real modal so the fields match.
  const fieldRow =
    'relative flex items-center rounded-lg border border-border py-2.5 pl-11 pr-4 text-ink'
  const fieldIcon = 'absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted'

  return (
    <article className="w-full max-w-sm bg-white rounded-2xl shadow-lg overflow-hidden pointer-events-none select-none">
      {/* Header: green category label, title, decorative round close button. */}
      <div className="relative px-6 pt-4 pb-3 border-b border-border">
        <p className="text-[11px] font-bold uppercase tracking-widest text-green mb-1">
          New session
        </p>
        <h2 className="text-xl font-bold text-ink">Host a game</h2>
        <span className="absolute top-4 right-5 w-7 h-7 flex items-center justify-center rounded-full border border-border text-ink-muted">
          ✕
        </span>
      </div>

      {/* Body */}
      <div className="flex flex-col gap-4 px-6 py-4">
        {/* When: a date field and a time field side by side. */}
        <div>
          <p className="text-[13px] font-bold mb-1.5">When</p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className={fieldRow}>
              <Calendar className={fieldIcon} size={18} />
              15/05/2026
            </div>
            <div className={fieldRow}>
              <Clock className={fieldIcon} size={18} />
              17:00
            </div>
          </div>
        </div>

        {/* Location: a search field plus a real static map of the spot. */}
        <div>
          <p className="text-[13px] font-bold mb-1.5">Location</p>
          <div className={`${fieldRow} text-sm`}>
            <MapPin className={fieldIcon} size={18} />
            Englischer Garten
          </div>
          {/* The static map image fills this box; object-cover crops it neatly. */}
          <div className="mt-3 h-32 rounded-lg border border-border overflow-hidden">
            <img
              src={MAP_IMAGE}
              alt="Map of the Englischer Garten in Munich"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Game Type: a segmented control with Casual selected. */}
        <div>
          <p className="text-[13px] font-bold mb-1.5">Game Type</p>
          <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-border">
            <span className="py-2.5 text-center text-sm font-semibold text-ink bg-green-soft">
              Casual
            </span>
            <span className="border-l border-border py-2.5 text-center text-sm font-semibold text-ink bg-white">
              ELO
            </span>
          </div>
        </div>

      </div>

      {/* Footer: summary on the left, Cancel + Create buttons on the right. */}
      <div className="flex items-center justify-between px-6 py-3 bg-[#f8faf9] border-t border-border">
        <p className="text-xs text-ink-muted">4 players · 1 slot is yours</p>
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-semibold py-2 px-5 rounded-full border border-border text-ink">
            Cancel
          </span>
          <span className="text-sm font-semibold py-2 px-5 rounded-full bg-green-dark text-white whitespace-nowrap">
            Create →
          </span>
        </div>
      </div>
    </article>
  )
}
