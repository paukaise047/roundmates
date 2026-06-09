import { Search } from 'lucide-react'

// The search + filter bar that sits above the friends list. Everything here is
// visual-only for now (the shell): the input, the two filter pills, and the sort
// dropdown don't do anything yet. TODO: wire real search / filter / sort later.
// `friendsCount` and `sameEloCount` fill the little numbers on the pills.
export default function FriendsToolbar({ friendsCount, sameEloCount }) {
  return (
    <div className="bg-card border border-border rounded-card shadow-card p-4">
      {/* Search input. The icon is absolutely positioned inside a relative wrapper,
          and the input gets left padding so the text never overlaps the icon. */}
      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
        <input
          type="text"
          placeholder="Search friends by name or ELO"
          className="w-full bg-surface border border-border rounded-lg py-2.5 pl-10 pr-4 text-[15px] placeholder:text-ink-muted"
        />
      </div>

      <div className="flex items-center gap-6 mt-4">
        {/* Filter pills. "All" is the active one (green-soft background, green-dark text);
            "Same ELO" is the inactive style. No onClick yet — purely visual. */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="text-sm font-medium py-1.5 px-3.5 rounded-full bg-green-soft text-green-dark border border-green"
          >
            All <span className="text-ink-muted ml-1">{friendsCount}</span>
          </button>
          <button
            type="button"
            className="text-sm font-medium py-1.5 px-3.5 rounded-full border border-border text-ink"
          >
            Same ELO <span className="text-ink-muted ml-1">{sameEloCount}</span>
          </button>
        </div>

        {/* Sort control. A plain <select> — easiest native dropdown, nothing wired up. */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-ink-muted">Sort by</span>
          <select className="text-sm font-medium border border-border rounded-lg py-1.5 px-3 bg-card">
            <option>Recently active</option>
            <option>ELO</option>
            <option>Name</option>
          </select>
        </div>
      </div>
    </div>
  )
}
