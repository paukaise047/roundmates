import { Search, UserPlus } from 'lucide-react'
import Avatar from '../ui/Avatar'

// Sidebar card for finding new players: a search box and a list of recent opponents
// you can add as friends. Visual-only for now — the search and "Add" buttons don't
// do anything yet (the shell). TODO: wire real player search + send-request later.
// `opponents` is an array of { id, name, color, when, elo }.
export default function FindPlayers({ opponents }) {
  return (
    <article className="bg-card border border-border rounded-card shadow-card overflow-hidden">
      <div className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Search size={18} className="text-green-dark" />
          <h3 className="font-semibold">Find players</h3>
        </div>

        {/* Search input with a green-tinted outline, matching the design. */}
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            placeholder="Search by name"
            className="w-full border border-green rounded-lg py-2.5 pl-9 pr-4 text-sm placeholder:text-ink-muted"
          />
        </div>
      </div>

      {/* Section label sitting on a faint band, like the design. */}
      <p className="bg-green-soft text-[11px] font-semibold tracking-wide text-ink-muted uppercase px-5 py-2">
        Recent opponents
      </p>

      <ul>
        {opponents.map((opponent) => (
          <li
            key={opponent.id}
            className="flex items-center justify-between gap-3 px-5 py-3 border-t border-border first:border-t-0"
          >
            <div className="flex items-center gap-3 min-w-0">
              {/* Recent opponents show a plain colored circle (no initials) in the design,
                  so we pass an empty initials string to the shared Avatar component. */}
              <Avatar initials="" size={40} color={opponent.color} />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{opponent.name}</p>
                <p className="text-[13px] text-ink-muted">
                  {opponent.when} · ELO {opponent.elo}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="shrink-0 inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-green-dark rounded-lg py-2 px-3 hover:bg-green"
            >
              <UserPlus size={16} /> Add
            </button>
          </li>
        ))}
      </ul>
    </article>
  )
}
