import { PartyPopper, CircleAlert, Check } from 'lucide-react'

// A notification banner in the top-right corner. Purely visual — the
// ToastProvider decides when it appears and removes it after 5s.
//   message — the text to show
//   ok      — true for success (light green + party popper), false for an error,
//             or 'neutral' for a low-key confirmation (grey + check)
export default function Toast({ message, ok }) {
  // Three looks. Success uses the soft green #F0FDF4 with our dark-green text and
  // a party popper; errors reuse the light-red style from the results modal
  // (red-50 / red-200 / red-700); neutral is a plain grey check for routine
  // confirmations like "Friend request sent" that don't warrant celebrating.
  let Icon
  let styles
  if (ok === 'neutral') {
    Icon = Check
    styles = 'bg-card border-border text-ink'
  } else if (ok) {
    Icon = PartyPopper
    styles = 'bg-[#F0FDF4] border-green-soft text-green-dark'
  } else {
    Icon = CircleAlert
    styles = 'bg-red-50 border-red-200 text-red-700'
  }

  return (
    // animate-toast-life (index.css) fades + slides it in, holds, then fades
    // out over 5s. z-[60] keeps it above the Modal (z-50) so it shows on top.
    <div
      className={`fixed top-6 right-6 z-[60] flex items-center gap-3 max-w-md rounded-xl border px-5 py-4 shadow-lg animate-toast-life ${styles}`}
    >
      {/* shrink-0 stops the icon from squashing when the message is long. */}
      <Icon size={26} className="shrink-0" />
      <p className="text-sm font-semibold">{message}</p>
    </div>
  )
}
