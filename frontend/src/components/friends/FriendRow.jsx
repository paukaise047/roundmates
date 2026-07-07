import Avatar from '../ui/Avatar'

// One row in the "Your Friends" list. Takes a single friend object and lays it out
// in four columns: who they are, their ELO, their last game, and a last-5-games summary.
// onRemove(friend) is called when the user clicks the remove (✕) button.
export default function FriendRow({ friend, onRemove }) {
  // eloThisMonth drives the little arrow under the ELO: up = green, down = red, 0 = flat/grey.
  // We pick the symbol and color once here so the JSX below stays readable.
  let deltaSymbol = '—'
  let deltaColor = 'text-ink-muted'
  let deltaValue = 0
  if (friend.eloThisMonth > 0) {
    deltaSymbol = '▲'
    deltaColor = 'text-green'
    deltaValue = friend.eloThisMonth
  } else if (friend.eloThisMonth < 0) {
    deltaSymbol = '▼'
    deltaColor = 'text-loss'
    // Math.abs() drops the minus sign so we show "12", not "-12", next to the ▼.
    deltaValue = Math.abs(friend.eloThisMonth)
  }

  return (
    // On phones this is a stacked card (name row on top, stats grid below); from
    // sm up it's the original single row. flex-col → sm:flex-row does the switch.
    <article className="bg-card border border-border rounded-card shadow-card px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
      {/* Column 1: avatar + name (grows to fill the leftover space). On mobile the
          remove ✕ rides along at the end of this row; on desktop it's hidden here
          and shown again at the very end of the article (see below). */}
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <Avatar src={friend.src} initials={friend.initials} size={48} color={friend.color} />
        <p className="font-semibold text-[17px] truncate">{friend.name}</p>
        <button
          type="button"
          onClick={() => onRemove?.(friend)}
          title="Remove friend"
          aria-label={`Remove ${friend.name}`}
          className="sm:hidden ml-auto shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border text-ink-muted hover:bg-green-soft hover:text-loss cursor-pointer"
        >
          ✕
        </button>
      </div>

      {/* Stats. On mobile this is a 2-column grid under the name; on sm+ the
          `contents` display makes this wrapper stop being its own box, so its
          three children rejoin the article's flex row as the original columns. */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:contents">
        {/* ELO, with the trend arrow on its own line below. The arrow/number is
            the friend's net ELO change this month. */}
        <div className="sm:w-28 sm:shrink-0">
          <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase mb-1">ELO</p>
          <p className="font-bold text-[17px]">{friend.elo}</p>
          <p className="text-sm mt-1">
            <span className={`font-semibold ${deltaColor}`}>
              {deltaSymbol} {deltaValue}
            </span>{' '}
            <span className="text-ink-muted">this month</span>
          </p>
        </div>

        {/* Last game date + place. truncate so a long spot name can't widen a
            narrow mobile column. */}
        <div className="sm:w-40 sm:shrink-0 min-w-0">
          <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase mb-1">Last game</p>
          <p className="font-bold text-[15px]">{friend.lastGameWhen}</p>
          <p className="text-sm text-ink-muted mt-1 truncate">{friend.lastGamePlace}</p>
        </div>

        {/* Last 5 games — W/L tally, five colored dots, and the games-played line */}
        <div className="sm:w-44 sm:shrink-0">
          <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase mb-1">Last 5 games</p>
          <div className="flex items-center gap-2">
            <span className="font-bold text-[15px]">
              <span className="text-green">{friend.wins}W</span> –{' '}
              <span className="text-loss">{friend.losses}L</span>
            </span>
            <span className="flex items-center gap-1">
              {/* One dot per result. Green for a win, red (loss color) for a loss.
                  index is fine as the key here: the list is fixed and never reordered. */}
              {friend.results.map((result, index) => (
                <span
                  key={index}
                  className={`w-2 h-2 rounded-full ${result === 'W' ? 'bg-green' : 'bg-loss'}`}
                />
              ))}
            </span>
          </div>
          <p className="text-sm text-ink-muted mt-1">
            Games played: {friend.gamesPlayed}
          </p>
        </div>
      </div>

      {/* Remove friend (desktop): a small ✕ button at the end of the row. The
          mobile copy lives up in the name row instead; both call onRemove. */}
      <button
        type="button"
        onClick={() => onRemove?.(friend)}
        title="Remove friend"
        aria-label={`Remove ${friend.name}`}
        className="hidden sm:inline-flex w-9 h-9 shrink-0 items-center justify-center rounded-lg border border-border text-ink-muted hover:bg-green-soft hover:text-loss cursor-pointer"
      >
        ✕
      </button>
    </article>
  )
}
