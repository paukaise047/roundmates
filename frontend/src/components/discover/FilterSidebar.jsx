import { ChevronLeft, ChevronRight } from 'lucide-react'
import FilterGroup from './FilterGroup'

// The available choices for each filter group. Kept here next to the sidebar
// since this is the only place they're used. (Distance is a slider, not pills,
// so it has a min/max instead of a list of options.)
const MIN_DISTANCE = 1
const MAX_DISTANCE = 20
const DATE_OPTIONS = ['Today', 'Tomorrow', 'This week']
const SLOT_OPTIONS = ['1', '2', '3', 'Any']
const EQUIPMENT_OPTIONS = ['Any', 'Set confirmed']
const GAME_TYPE_OPTIONS = ['Casual', 'ELO']

// The left filter panel on the Discover page. It doesn't own the filter state —
// the page does — so it just shows the current `filters` and reports clicks back
// up through `onChange(key, value)`.
//
// Props:
//   filters    – the current selections, e.g. { distance: '3 km', date: 'Today', ... }
//   onChange   – called with (key, value) when a pill is clicked
//   onReset    – called when the Reset button is clicked
//   collapsed  – when true the panel is hidden down to a thin strip
//   onToggle   – flips the collapsed state (the chevron button)
export default function FilterSidebar({ filters, onChange, onReset, collapsed, onToggle }) {
  // Collapsed view: just a narrow column with a chevron to open it again.
  if (collapsed) {
    return (
      <aside className="w-12 shrink-0 border-r border-border py-6 flex justify-center">
        <button
          type="button"
          onClick={onToggle}
          className="text-ink-muted hover:text-ink cursor-pointer"
          aria-label="Show filters"
        >
          <ChevronRight size={18} />
        </button>
      </aside>
    )
  }

  return (
    <aside className="w-64 shrink-0 border-r border-border px-5 py-6">
      {/* Chevron sits at the top-right, like in the design. */}
      <div className="flex justify-end mb-2">
        <button
          type="button"
          onClick={onToggle}
          className="text-ink-muted hover:text-ink cursor-pointer"
          aria-label="Hide filters"
        >
          <ChevronLeft size={18} />
        </button>
      </div>

      {/* The five filter groups, each wired to one field of the filters object. */}
      <div className="flex flex-col gap-5">
        {/* Distance is a slider. The label shows the current value on the right.
            A range input's value is always a string, so we wrap it in Number()
            to keep filters.distance an actual number. */}
        <div>
          <p className="text-sm font-semibold text-ink mb-2 flex justify-between">
            <span>Distance</span>
            <span className="text-green-dark">{filters.distance} km</span>
          </p>
          <input
            type="range"
            min={MIN_DISTANCE}
            max={MAX_DISTANCE}
            step="1"
            value={filters.distance}
            onChange={(event) => onChange('distance', Number(event.target.value))}
            className="w-full accent-green-dark cursor-pointer"
          />
          <div className="flex justify-between text-xs text-ink-muted mt-1">
            <span>{MIN_DISTANCE} km</span>
            <span>{MAX_DISTANCE} km</span>
          </div>
        </div>

        <FilterGroup
          label="Date"
          options={DATE_OPTIONS}
          value={filters.date}
          onChange={(value) => onChange('date', value)}
        />
        <FilterGroup
          label="Open Slots"
          options={SLOT_OPTIONS}
          value={filters.slots}
          onChange={(value) => onChange('slots', value)}
        />
        <FilterGroup
          label="Equipment"
          options={EQUIPMENT_OPTIONS}
          value={filters.equipment}
          onChange={(value) => onChange('equipment', value)}
        />
        <FilterGroup
          label="Game Type"
          options={GAME_TYPE_OPTIONS}
          value={filters.gameType}
          onChange={(value) => onChange('gameType', value)}
        />
      </div>

      {/* Apply doesn't do anything yet — there are no games to filter. Reset puts
          every group back to its default selection. */}
      <button
        type="button"
        className="w-full bg-green-dark text-white font-semibold py-3 rounded-lg mt-7 hover:opacity-90 cursor-pointer"
      >
        Apply Filter
      </button>
      <button
        type="button"
        onClick={onReset}
        className="w-full border border-border text-ink font-semibold py-3 rounded-lg mt-3 hover:bg-surface cursor-pointer"
      >
        Reset
      </button>
    </aside>
  )
}
