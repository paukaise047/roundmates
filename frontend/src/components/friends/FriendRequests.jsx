import Avatar from '../ui/Avatar'

// Static demo data, used when no `requests` prop is passed (e.g. the landing page).
const demoRequests = [
  { initials: 'AB', name: 'Anna Brenner', mutual: 2, color: '#1a201d' },
  { initials: 'MS', name: 'Manish Shander', mutual: 0, color: '#c47f3d' },
  { initials: 'CM', name: 'Clara Mendel', mutual: 5, color: '#4a90c4' },
]

// The "Friend requests" card. On the landing page it shows the demo data above as a
// marketing mock (no handlers). The Friends page passes its own `requests` array plus
// onAccept/onDecline. The buttons call those handlers with the request; on the landing
// page the handlers are undefined, so optional chaining (?.) makes the clicks no-ops.
// Each request is { requestId?, id?, name, initials, color, src?, subtitle? | mutual? }.
export default function FriendRequests({ requests = demoRequests, onAccept, onDecline, seeAllHref = '#' }) {
  return (
    <article className="w-full max-w-sm bg-card border border-border rounded-card shadow-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold">Friend requests</h3>
          <span className="text-xs font-medium text-white bg-green-dark w-5 h-5 inline-flex items-center justify-center rounded-full">
            {requests.length}
          </span>
        </div>
        <a href={seeAllHref} className="text-sm font-medium text-green-dark hover:underline">
          See all
        </a>
      </div>

      {requests.length === 0 ? (
        <p className="text-sm text-ink-muted">No pending requests.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {requests.map((request) => (
            <li key={request.requestId ?? request.name} className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar src={request.src} initials={request.initials} size={40} color={request.color} />
                <div>
                  <p className="text-sm font-semibold">{request.name}</p>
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
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-green-dark text-white hover:bg-green"
                >
                  ✓
                </button>
                <button
                  type="button"
                  onClick={() => onDecline?.(request)}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border text-ink-muted hover:bg-green-soft"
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
