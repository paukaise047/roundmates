// One labelled group of filter pills in the Discover sidebar (e.g. "Distance"
// with the options 1 km / 3 km / 5 km / Any). Purely presentational: it shows
// which option is selected and tells the parent when a different one is clicked.
//
// Props:
//   label    – the group title shown above the pills
//   options  – array of strings, one pill per entry
//   value    – the currently selected option (string)
//   onChange – called with the clicked option when a pill is pressed
export default function FilterGroup({ label, options, value, onChange }) {
  return (
    <div>
      <p className="text-sm font-semibold text-ink mb-2">{label}</p>

      {/* flex-wrap so the pills flow onto a second line if they don't fit. */}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          // The pill is "active" when its option matches the selected value.
          // We pick the matching styling based on this boolean.
          const isActive = option === value

          return (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              className={`text-sm font-medium py-1.5 px-3.5 rounded-full cursor-pointer ${
                isActive
                  ? 'bg-green-soft text-green-dark border border-green'
                  : 'border border-border text-ink'
              }`}
            >
              {option}
            </button>
          )
        })}
      </div>
    </div>
  )
}
