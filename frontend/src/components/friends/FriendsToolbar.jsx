import { Search } from 'lucide-react'

// The search + sort bar above the friends list. This is a "controlled"
// component: it holds no state of its own. The parent (FriendsPage) passes the
// current values (search, sort) and the callbacks to change them, so the parent
// stays the single source of truth.
//   - search / onSearchChange: the name/email search box
//   - sort / onSortChange: the sort dropdown ('active' | 'elo' | 'name')
export default function FriendsToolbar({
  search,
  onSearchChange,
  sort,
  onSortChange,
}) {
  return (
    <div className="bg-card border border-border rounded-card shadow-card p-4">
      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search friends by name or email"
          className="w-full bg-surface border border-border rounded-lg py-2.5 pl-10 pr-4 text-[15px] placeholder:text-ink-muted"
        />
      </div>

      <div className="flex items-center gap-2 mt-4">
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
  )
}
