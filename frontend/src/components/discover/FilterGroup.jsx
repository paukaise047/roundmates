// One labelled group of filter pills (e.g. "Open Slots" with 1+ open / 2+ open /
// …). Purely presentational: it shows which option is selected and tells the
// parent when a different one is clicked.
//
// Props:
//   label    – the group title shown above the pills
//   options  – array of either strings, or { label, value } objects when the text
//              shown on the pill differs from the value we store (e.g. "2+ open" → "2")
//   value    – the currently selected value (string)
//   onChange – called with the clicked option's value when a pill is pressed
export default function FilterGroup({ label, options, value, onChange }) {
  // Normalise to { label, value } so the rest of the component is uniform. A
  // plain string uses the same text for both the label and the stored value.
  const opts = options.map((option) =>
    typeof option === 'string' ? { label: option, value: option } : option
  )

  return (
    <div>
      <p className="text-sm font-semibold text-ink mb-2">{label}</p>

      {/* flex-wrap so the pills flow onto a second line if they don't fit. */}
      <div className="flex flex-wrap gap-2">
        {opts.map((option) => {
          // The pill is "active" when its value matches the selected value.
          const isActive = option.value === value

          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              className={`text-sm font-medium py-1.5 px-3.5 rounded-full cursor-pointer ${
                isActive
                  ? 'bg-green-soft text-green-dark border border-green'
                  : 'border border-border text-ink'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
