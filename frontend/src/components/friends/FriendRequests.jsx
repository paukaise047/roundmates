import Avatar from '../ui/Avatar'

// Static demo data, used when no `requests` prop is passed (e.g. the landing page).
const demoRequests = [
  { initials: 'AB', name: 'Anna Brenner', mutual: 2, color: '#1a201d', src: 'https://randomuser.me/api/portraits/women/90.jpg' },
  { initials: 'MS', name: 'Manish Shander', mutual: 0, color: '#c47f3d', src: 'https://randomuser.me/api/portraits/men/45.jpg' },
  { initials: 'CM', name: 'Clara Mendel', mutual: 5, color: '#4a90c4', src: 'https://randomuser.me/api/portraits/women/33.jpg' },
]

// The "Friend requests" card. On the landing page it shows the demo data above as a
// marketing mock (no handlers). The Friends pag
// e passes its own `requests` array plus
// onAccept/onDecline. The buttons call those handlers with the request; on the landing
// page the handlers are undefined, so optional chaining (?.) makes the clicks no-ops.
// Each request is { requestId?, id?, name, initials, color, src?, subtitle? | mutual? }.
export default function FriendRequests({ requests = demoRequests, onAccept, onDecline }) {
  // On the Friends page real handlers are passed, so the buttons act. On the
  // landing-page preview there are none, so we make the buttons purely visual:
  // `pointer-events-none` stops clicks, the cursor change, and the hover effect.
  const interactive = Boolean(onAccept || onDecline)

  return (
    <article className="w-full bg-card border border-border rounded-card shadow-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <h3 className="font-semibold">Friend requests</h3>
        <span className="text-xs font-medium text-white bg-green-dark w-5 h-5 inline-flex items-center justify-center rounded-full">
          {requests.length}
        </span>
      </div>

      {requests.length === 0 ? (
        <p className="text-sm text-ink-muted">No pending requests.</p>
      ) : (
        // max-h-62 (248px) fits ~5 rows (40px avatar + 12px gap each); overflow-y-auto scrolls the rest.
        <ul className="flex flex-col gap-3 max-h-62 overflow-y-auto pr-1">
          {requests.map((request) => (
            <li key={request.requestId ?? request.name} className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar src={request.src} initials={request.initials} size={40} color={request.color} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{request.name}</p>
                  {/* Real requests pass a subtitle ("ELO 1234"); the demo passes mutual. */}
                  <p className="text-[13px] text-ink-muted">
                    {request.subtitle ?? `${request.mutual} mutual`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAccept?.(request)}
                  className={`w-9 h-9 inline-flex items-center justify-center rounded-lg bg-green-dark text-white ${
                    interactive ? 'hover:bg-green cursor-pointer' : 'pointer-events-none'
                  }`}
                >
                  ✓
                </button>
                <button
                  type="button"
                  onClick={() => onDecline?.(request)}
                  className={`w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border text-ink-muted ${
                    interactive ? 'hover:bg-green-soft cursor-pointer' : 'pointer-events-none'
                  }`}
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
