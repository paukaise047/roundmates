import { useState } from 'react'
import FilterSidebar from '../components/discover/FilterSidebar'
import GameCard from '../components/landing/GameCard'

// The selections the page starts with — these match the highlighted pills in
// the design (3 km, Today, Any open slots, ELO). Reset returns to exactly this.
const DEFAULT_FILTERS = {
  distance: 3,
  date: 'Today',
  slots: 'Any',
  equipment: 'Any',
  gameType: 'ELO',
}

// Build the row of little chips shown above the games, derived from the current
// filters so it always matches the sidebar. We skip Equipment (the design only
// shows four chips) and word the slots/game-type chips to read naturally.
function activeChips(filters) {
  // For "Open Slots": "Any" → "Any open slots", "1" → "1 open slot" (singular),
  // any other number → "n open slots".
  let slotsChip
  if (filters.slots === 'Any') {
    slotsChip = 'Any open slots'
  } else if (filters.slots === '1') {
    slotsChip = '1 open slot'
  } else {
    slotsChip = `${filters.slots} open slots`
  }

  return [`${filters.distance} km`, filters.date, slotsChip, `${filters.gameType} Game`]
}

// Rendered inside MainLayout, which already supplies the AppNav and Footer, so
// this only builds the page body: the filter sidebar plus the games column.
export default function DiscoverPage() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [collapsed, setCollapsed] = useState(false)

  // No games yet — the list will come from the backend later. For now the grid
  // is empty and we show a friendly placeholder instead of cards.
  const games = []

  // Update one field of the filters object. We spread the existing fields and
  // then overwrite just [key] (a computed property name), so the other filters
  // keep their values and React gets a brand-new object to re-render from.
  function handleChange(key, value) {
    setFilters({ ...filters, [key]: value })
  }

  function handleReset() {
    setFilters(DEFAULT_FILTERS)
  }

  function toggleSidebar() {
    setCollapsed(!collapsed)
  }

  return (
    <div className="flex">
      <FilterSidebar
        filters={filters}
        onChange={handleChange}
        onReset={handleReset}
        collapsed={collapsed}
        onToggle={toggleSidebar}
      />

      <div className="flex-1 px-8 py-8">
        {/* Header: title + result count on the left, "Host a game" on the right. */}
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold">Open games in Munich</h1>
            <p className="text-ink-muted mt-1">{games.length} games found near you</p>
          </div>
          {/* Placeholder action for now — will open the "Host a game" Modal later. */}
          <button className="bg-green-dark text-white text-sm font-semibold py-2.5 px-4 rounded-lg hover:opacity-90 cursor-pointer">
            + Host a game
          </button>
        </div>

        {/* The active filters as read-only chips, derived from the sidebar state. */}
        <div className="flex flex-wrap gap-3 mt-5">
          {activeChips(filters).map((chip) => (
            <span
              key={chip}
              className="text-sm font-medium text-green-dark bg-green-soft border border-green py-1.5 px-4 rounded-full"
            >
              {chip}
            </span>
          ))}
        </div>

        {/* Games grid (empty for now) or the empty-state message. */}
        {games.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-8">
            {games.map((game) => (
              <GameCard key={game.id} {...game} />
            ))}
          </div>
        ) : (
          <p className="text-ink-muted mt-10">No open games match these filters yet.</p>
        )}
      </div>
    </div>
  )
}
