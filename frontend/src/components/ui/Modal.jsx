// Reusable modal overlay for all large popups in the app.
// Used by: Host a game, Join game, Enter results, Edit profile.
// Provides the shared shell: dark backdrop, white card, header with green
// category + title + close button, scrollable body, grey footer.
// Each feature only supplies its own content via props:
//   category — green uppercase label (e.g. "New session", "Match result")
//   title    — bold heading (e.g. "Host a game", "Enter results")
//   footer   — JSX for the bottom bar (buttons, info text)
//   children — the form / body content
export default function Modal({ open, onClose, category, title, subtitle, footer, children }) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Dark overlay — click to close */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      {/* Modal card */}
      <div className="relative flex flex-col bg-white rounded-2xl shadow-lg w-full max-w-2xl mx-4 max-h-[90vh]">

        {/* Header: green category label, title, close button */}
        <div className="px-7 pt-5 pb-4 border-b border-border">
          {category && (
            <p className="text-xs font-bold uppercase tracking-widest text-green mb-1">
              {category}
            </p>
          )}
          <h2 className="text-[22px] font-bold text-ink">{title}</h2>
          {subtitle && (
            <p className="text-sm text-ink-muted mt-1">{subtitle}</p>
          )}
          <button
            onClick={onClose}
            className="absolute top-5 right-5 w-7 h-7 flex items-center justify-center rounded-full border border-border text-ink-muted hover:text-ink cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Body: scrollable individual content */}
        <div className="flex-1 overflow-y-auto px-7 py-5">
          {children}
        </div>

        {/* Footer: grey bar with action buttons */}
        {footer && (
          <div className="px-7 py-4 bg-[#f8faf9] border-t border-border rounded-b-2xl text-base">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
