// A small on/off switch (the sliding "pill" kind).
// Controlled: the parent owns `checked` and updates it inside `onChange`.
// type="button" so it never submits a surrounding <form>.
// role="switch" + aria-checked tell screen readers this is a toggle.
// `disabled` (default false) greys it out and blocks clicks — the native
// disabled attribute stops onClick, so onChange never fires when disabled.
export default function Toggle({ checked, onChange, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${
        checked ? 'bg-green-dark' : 'bg-gray-300'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      {/* The white knob. It slides right (translate-x-5) when checked. */}
      <span
        className={`absolute left-0.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : ''
        }`}
      />
    </button>
  )
}
