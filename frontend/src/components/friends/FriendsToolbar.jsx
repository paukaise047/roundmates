import { Search } from 'lucide-react'

// The search + filter bar above the friends list. This is a "controlled"
// component: it holds no state of its own. The parent (FriendsPage) passes the
// current values (search, filter, sort) and the callbacks to change them, so
// the parent stays the single source of truth.
//   - search / onSearchChange: the name search box
//   - filter / onFilterChange: the "All" vs "Same ELO" pills ('all' | 'sameElo')
//   - sort / onSortChange: the sort dropdown ('active' | 'elo' | 'name')
//   - friendsCount / sameEloCount: the little numbers on the pills
export default function FriendsToolbar({
  friendsCount,
  sameEloCount,
  search,
  onSearchChange,
  filter,
  onFilterChange,
  sort,
  onSortChange,
}) {
  // Shared pill classes; we swap the colors based on which pill is active.
  const activePill = 'bg-green-soft text-green-dark border border-green'
  const inactivePill = 'border border-border text-ink'

  return (
    <div className="bg-card border border-border rounded-card shadow-card p-4">
      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search friends by name"
          className="w-full bg-surface border border-border rounded-lg py-2.5 pl-10 pr-4 text-[15px] placeholder:text-ink-muted"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:gap-6 mt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onFilterChange('all')}
            className={`text-sm font-medium py-1.5 px-3.5 rounded-full ${filter === 'all' ? activePill : inactivePill}`}
          >
            All <span className="text-ink-muted ml-1">{friendsCount}</span>
          </button>
          <button
            type="button"
            onClick={() => onFilterChange('sameElo')}
            className={`text-sm font-medium py-1.5 px-3.5 rounded-full ${filter === 'sameElo' ? activePill : inactivePill}`}
          >
            Same ELO <span className="text-ink-muted ml-1">{sameEloCount}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm text-ink-muted">Sort by</span>
          {/* The <option> values map to what the parent/backend understands. */}
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value)}
            className="text-sm font-medium border border-border rounded-lg py-1.5 px-3 bg-card"
          >
            <option value="active">Recently active</option>
            <option value="elo">ELO</option>
            <option value="name">Name</option>
          </select>
        </div>
      </div>
    </div>
  )
}
