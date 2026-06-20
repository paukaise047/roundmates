// A small reusable "are you sure?" popup. Unlike the big Modal (host a game,
// enter results), this is a compact yes/no dialog meant for confirming an
// action before it runs. The parent controls whether it shows via `open`.
//   open         — true to display the dialog
//   title        — bold heading (e.g. "Remove friend?")
//   message      — the explanation line under the title
//   confirmLabel — text on the confirm button (default "Confirm")
//   cancelLabel  — text on the cancel button (default "Cancel")
//   destructive  — true colors the confirm button red (for delete/remove)
//   onConfirm    — called when the user confirms
//   onCancel     — called on cancel, on the close button, or on backdrop click
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}) {
  // Render nothing at all while closed.
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Dark overlay — click to cancel. */}
      <div className="absolute inset-0 bg-black/40" onClick={onCancel} />

      {/* Dialog card — smaller than the main Modal. */}
      <div className="relative bg-white rounded-2xl shadow-lg w-full max-w-sm mx-4 p-6">
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {message && <p className="text-sm text-ink-muted mt-2">{message}</p>}

        <div className="flex justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={onCancel}
            className="text-sm font-semibold py-2.5 px-5 rounded-full border border-border text-ink hover:bg-[#f1f4f3] cursor-pointer"
          >
            {cancelLabel}
          </button>
          {/* Red when destructive (remove/delete), dark green otherwise. */}
          <button
            type="button"
            onClick={onConfirm}
            className={`text-sm font-semibold py-2.5 px-5 rounded-full text-white hover:opacity-90 cursor-pointer ${
              destructive ? 'bg-loss' : 'bg-green-dark'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
