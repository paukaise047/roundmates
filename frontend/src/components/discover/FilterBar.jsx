import { useEffect, useRef, useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import FilterGroup from "./FilterGroup";
import LocationFilter from "./LocationFilter";
import Modal from "../ui/Modal";

// The available choices for each filter. Kept here next to the bar since this is
// the only place they're used. (Distance is a slider, so it has a min/max instead
// of a list of options.)
const MIN_DISTANCE = 1;
const MAX_DISTANCE = 20;
const DATE_OPTIONS = ["Any", "Today", "Tomorrow", "This week"];
// The label shown on each slot pill differs from the value we store ("2+ open"
// is clearer for users, but the filter logic still works with "2").
const SLOT_OPTIONS = [
  { label: "1+ open", value: "1" },
  { label: "2+ open", value: "2" },
  { label: "3 open", value: "3" },
  { label: "Any", value: "Any" },
];
const GAME_TYPE_OPTIONS = ["Any", "Casual", "ELO"];
const EQUIPMENT_OPTIONS = ["Any", "Set confirmed"];

// A date the user typed into the picker looks like "2026-06-20". The preset pills
// ("Today", "This week", …) are words, so this tells the two apart.
function isExactDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

// --- Helpers that turn the current selection into a short pill label. ---

function dateLabel(value) {
  if (value === "Any") {
    return "Any date";
  }
  if (isExactDate(value)) {
    return new Date(value).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }
  return value; // a preset word: "Today" / "Tomorrow" / "This week"
}

function slotsLabel(value) {
  return value === "Any" ? "Any slots" : `${value}+ open`;
}

function typeGearLabel(gameType, equipment) {
  // Show only the parts that are actually narrowing the results.
  const parts = [];
  if (gameType !== "Any") {
    parts.push(gameType);
  }
  if (equipment === "Set confirmed") {
    parts.push("Set confirmed");
  }
  return parts.length > 0 ? parts.join(" · ") : "Type & gear";
}

// One pill in the bar plus the dropdown it opens. `active` highlights the pill
// when its filter is set to something other than the default.
function FilterPill({ label, active, isOpen, onToggle, children }) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`inline-flex items-center gap-1.5 text-sm font-medium py-2 px-4 rounded-full border cursor-pointer ${
          active || isOpen
            ? "bg-green-soft text-green-dark border-green"
            : "border-border text-ink hover:bg-surface"
        }`}
      >
        {label}
        <ChevronDown size={15} />
      </button>

      {/* The dropdown panel, shown only when this pill is open. */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-2 z-10 w-72 max-w-[calc(100vw-2rem)] bg-card border border-border rounded-xl shadow-card p-4">
          {children}
        </div>
      )}
    </div>
  );
}

// --- The body of each filter, extracted so the desktop pill dropdowns AND the
//     mobile "Filters" popup render the exact same controls. Each is controlled
//     by the page: it shows the current `filters` and reports changes back up
//     through onChange(key, value). ---

// Distance — a slider from MIN to MAX km.
function DistanceControl({ filters, onChange }) {
  return (
    <div>
      <p className="text-sm font-semibold text-ink mb-2 flex justify-between">
        <span>Distance</span>
        <span className="text-green-dark">{filters.distance} km</span>
      </p>
      {/* A range input's value is always a string, so Number() keeps
          filters.distance an actual number. */}
      <input
        type="range"
        min={MIN_DISTANCE}
        max={MAX_DISTANCE}
        step="1"
        value={filters.distance}
        onChange={(event) => onChange("distance", Number(event.target.value))}
        className="w-full accent-green-dark cursor-pointer"
      />
      <div className="flex justify-between text-xs text-ink-muted mt-1">
        <span>{MIN_DISTANCE} km</span>
        <span>{MAX_DISTANCE} km</span>
      </div>
    </div>
  );
}

// Date — preset pills, plus an exact-day picker below them.
function DateControl({ filters, onChange }) {
  return (
    <div>
      <FilterGroup
        label="Date"
        options={DATE_OPTIONS}
        value={filters.date}
        onChange={(value) => onChange("date", value)}
      />
      {/* Pick an exact day. Setting a date overrides the pills above; clearing
          it (empty value) falls back to "Any". A date input's value is always a
          "YYYY-MM-DD" string, which is exactly what our date filter expects. */}
      <input
        type="date"
        value={isExactDate(filters.date) ? filters.date : ""}
        onChange={(event) => onChange("date", event.target.value || "Any")}
        className="mt-3 w-full text-sm border border-border rounded-lg py-1.5 px-3 text-ink cursor-pointer"
      />
    </div>
  );
}

// Open Slots — how many free spots a game must still have.
function SlotsControl({ filters, onChange }) {
  return (
    <FilterGroup
      label="Open Slots"
      options={SLOT_OPTIONS}
      value={filters.slots}
      onChange={(value) => onChange("slots", value)}
    />
  );
}

// Game type & equipment — related, so they share one section.
function TypeGearControl({ filters, onChange }) {
  return (
    <div className="flex flex-col gap-4">
      <FilterGroup
        label="Game Type"
        options={GAME_TYPE_OPTIONS}
        value={filters.gameType}
        onChange={(value) => onChange("gameType", value)}
      />
      <FilterGroup
        label="Equipment"
        options={EQUIPMENT_OPTIONS}
        value={filters.equipment}
        onChange={(value) => onChange("equipment", value)}
      />
    </div>
  );
}

// The horizontal filter bar above the results. It doesn't own the filter state —
// the page does — so it just shows the current `filters` and reports changes back
// up through `onChange(key, value)`. It only tracks which dropdown is open.
//
// Props:
//   filters          – the current selections, e.g. { distance: 20, date: 'Any', ... }
//   onChange         – called with (key, value) when a control changes
//   onReset          – called when the "Reset all" link is clicked
//   showReset        – whether to render the "Reset all" link
//   location         – the point we measure distances from: { latitude, longitude, label },
//                       or null when no location is set (then distance doesn't filter at all)
//   onLocationChange – called with a chosen place when the user picks a new location
//   onLocationReset  – called when the user clears the location
//   resultCount      – how many games currently match, shown on the popup's "Show N games" button
//   activeCount      – how many filters are set away from their default, shown as a badge on mobile
export default function FilterBar({ filters, onChange, onReset, showReset, location, onLocationChange, onLocationReset, resultCount, activeCount }) {
  // Which dropdown is open right now ('distance' | 'date' | 'slots' | 'type'),
  // or null when none is open. Only one can be open at a time.
  const [openKey, setOpenKey] = useState(null);

  // Whether the mobile "Filters" popup is open. Only used below sm; on desktop
  // the pills are shown inline instead.
  const [sheetOpen, setSheetOpen] = useState(false);

  // A reference to the whole bar so we can tell "inside" clicks from "outside".
  const barRef = useRef(null);

  // Close the open dropdown when the user clicks anywhere outside the bar. We
  // listen on the document for the duration this component is mounted, and remove
  // the listener again in the cleanup function React runs before unmount.
  useEffect(() => {
    function handleClickOutside(event) {
      if (openKey && barRef.current && !barRef.current.contains(event.target)) {
        setOpenKey(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [openKey]);

  // Open the clicked pill, or close it if it was already open.
  function toggle(key) {
    setOpenKey((current) => (current === key ? null : key));
  }

  return (
    <>
      {/* Desktop (sm and up): the inline pill bar. Each pill opens a small
          dropdown with the matching control. Hidden on phones. */}
      <div ref={barRef} className="hidden sm:flex flex-wrap items-center gap-3 mt-5">
        {/* Location — the point distances are measured from. Picking a suggestion
            reports it up and closes the dropdown. */}
        <FilterPill
          label={location ? location.label : "Add location"}
          active={false}
          isOpen={openKey === "location"}
          onToggle={() => toggle("location")}
        >
          <LocationFilter
            onSelect={(place) => {
              onLocationChange(place);
              setOpenKey(null);
            }}
            onReset={() => {
              onLocationReset();
              setOpenKey(null);
            }}
          />
        </FilterPill>

        {/* Distance — a slider inside the dropdown. */}
        <FilterPill
          label={`Within ${filters.distance} km`}
          active={filters.distance !== MAX_DISTANCE}
          isOpen={openKey === "distance"}
          onToggle={() => toggle("distance")}
        >
          <DistanceControl filters={filters} onChange={onChange} />
        </FilterPill>

        {/* Date — preset pills, plus an exact-day picker below them. */}
        <FilterPill
          label={dateLabel(filters.date)}
          active={filters.date !== "Any"}
          isOpen={openKey === "date"}
          onToggle={() => toggle("date")}
        >
          <DateControl filters={filters} onChange={onChange} />
        </FilterPill>

        {/* Open Slots. */}
        <FilterPill
          label={slotsLabel(filters.slots)}
          active={filters.slots !== "Any"}
          isOpen={openKey === "slots"}
          onToggle={() => toggle("slots")}
        >
          <SlotsControl filters={filters} onChange={onChange} />
        </FilterPill>

        {/* Game type & equipment — related, so they share one dropdown. */}
        <FilterPill
          label={typeGearLabel(filters.gameType, filters.equipment)}
          active={filters.gameType !== "Any" || filters.equipment !== "Any"}
          isOpen={openKey === "type"}
          onToggle={() => toggle("type")}
        >
          <TypeGearControl filters={filters} onChange={onChange} />
        </FilterPill>

        {/* Reset link — only shown when at least one filter is off its default. */}
        {showReset && (
          <button
            type="button"
            onClick={onReset}
            className="text-sm font-medium text-green-dark underline hover:opacity-80 cursor-pointer"
          >
            Reset all
          </button>
        )}
      </div>

      {/* Mobile (below sm): a single "Filters" button that opens a popup with
          all the same controls stacked. A badge shows how many filters are set. */}
      <div className="sm:hidden mt-5">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="inline-flex items-center gap-1.5 text-sm font-medium py-2 px-4 rounded-full border border-border text-ink hover:bg-surface cursor-pointer"
        >
          <SlidersHorizontal size={15} />
          Filters
          {activeCount > 0 && (
            <span className="ml-1 bg-green-dark text-white text-xs font-semibold rounded-full px-1.5">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      {/* The mobile filter popup. Reuses the shared Modal. Filters apply live,
          so "Show N games" just closes it over the already-filtered list. */}
      <Modal
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        category="Discover"
        title="Filters"
        footer={
          <div className="flex items-center justify-between">
            {/* Reset link on the left once any filter is set, else an empty
                spacer so the "Show" button stays right-aligned. */}
            {showReset ? (
              <button
                type="button"
                onClick={onReset}
                className="text-sm font-medium text-green-dark underline hover:opacity-80 cursor-pointer"
              >
                Reset all
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="bg-green-dark text-white text-sm font-semibold py-2.5 px-5 rounded-full hover:opacity-90 cursor-pointer"
            >
              Show {resultCount} games
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          {/* Picking a location here does NOT close the popup (unlike the
              desktop pill), so the user can keep adjusting other filters. */}
          <LocationFilter onSelect={onLocationChange} onReset={onLocationReset} />
          <DistanceControl filters={filters} onChange={onChange} />
          <DateControl filters={filters} onChange={onChange} />
          <SlotsControl filters={filters} onChange={onChange} />
          <TypeGearControl filters={filters} onChange={onChange} />
        </div>
      </Modal>
    </>
  );
}
