import { useState } from 'react'
import { useUser } from '../../hooks/useUser'
import Modal from '../ui/Modal'
import LocationPicker from './LocationPicker'
import Toggle from '../ui/Toggle'
import { Calendar, Clock } from 'lucide-react'

// The "Host a game" popup, shared by the Games page and the Discover page so
// both open the exact same form. The parent only controls whether it's shown:
//   open    — true to display the modal
//   onClose — called when the user cancels, closes, or submits
export default function HostGameModal({ open, onClose }) {
  // The logged-in user from the shared context (null until /me resolves).
  // We only read their ELO to show the automatic range for ELO games.
  const user = useUser()

  // Form state for the fields in the popup.
  // "When" is two inputs but one moment in time, so we keep the date and the
  // time as separate strings and combine them only when we submit.
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [spot, setSpot] = useState(null)
  const [gameType, setGameType] = useState('Casual')
  const [bringingSet, setBringingSet] = useState(false)
  const [premiumOnly, setPremiumOnly] = useState(false)
  const [shareNumber, setShareNumber] = useState(true)

  // Handles the form submission.
  function handleSubmit(e) {
    e.preventDefault() // stop the browser's default page reload

    // Without both a date and a time we can't build a valid moment, so stop
    // here — `new Date('T')` is "Invalid Date" and toISOString() would throw.
    if (!date || !time) return

    // The date input gives "2026-06-28" and the time input gives "17:00".
    // Joining them with "T" makes "2026-06-28T17:00", which the browser reads
    // as LOCAL (Munich) time; toISOString() converts it to the UTC string the
    // backend stores.
    const scheduledAt = new Date(`${date}T${time}`).toISOString()

    // TODO: POST { startTime, spot, gameType, ... } to the backend.
    console.log({ scheduledAt, spot, gameType, bringingSet, premiumOnly, shareNumber })
    onClose() // close the modal for now
  }

  // Shared class strings so the inputs stay visually consistent.
  const inputClasses = "w-full rounded-lg border border-border py-3 pl-12 pr-4 text-ink placeholder:text-ink-muted focus:outline-none focus:border-green"
  const iconClasses = "absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"

  // ELO band shown for ELO games: the user's rating ± 100. (Assumption — swap
  // in the real range once the backend defines it.)
  const userElo = user?.elo
  const eloBand = userElo ? `${userElo - 100}–${userElo + 100}` : '—'

  return (
    <Modal
      open={open}
      onClose={onClose}
      category="New session"
      title="Host a game"
      footer={
        <div className="flex items-center justify-between">
          {/* Left: summary text about the game being created. */}
          <p className="text-sm text-ink-muted">4 players · 1 slot is yours</p>
          {/* Right: cancel (ghost) + create (dark green pill) buttons. */}
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="text-sm font-semibold py-2.5 px-6 rounded-full border border-border text-ink hover:bg-[#f1f4f3] cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              className="bg-green-dark text-white text-sm font-semibold py-2.5 px-6 rounded-full hover:opacity-90 cursor-pointer"
            >
              Create game →
            </button>
          </div>
        </div>
      }
    >
      <form
        className='flex flex-col gap-5'
        onSubmit={handleSubmit}>
        <div>
          <label className="block text-sm font-bold mb-2">When</label>
          <div className='grid grid-cols-2 gap-3'>
            <div className="relative">
              <Calendar className={iconClasses} size={20} />
              <input
                type='date'
                value={date}
                onClick={(e) => e.currentTarget.showPicker?.()}
                onChange={(e) => setDate(e.target.value)}
                className={`${inputClasses} cursor-pointer`}
              />
            </div>
            <div className="relative">
              <Clock className={iconClasses} size={20} />
              <input
                type='time'
                value={time}
                onClick={(e) => e.currentTarget.showPicker?.()}
                onChange={(e) => setTime(e.target.value)}
                className={`${inputClasses} cursor-pointer`}
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold mb-2">Location</label>
          <LocationPicker onChange={setSpot} />
        </div>

        <div>
          {/* Label on the left, a short hint on the right. */}
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-bold">Game Type</label>
            <p className="text-sm text-ink-muted">Casual games don’t impact your ELO</p>
          </div>

          {/* Segmented control: two halves, the active one highlighted.
              type="button" stops these from submitting the form. */}
          <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-border">
            <button
              type="button"
              onClick={() => setGameType('Casual')}
              className={`py-3 font-semibold text-ink ${gameType === 'Casual' ? 'bg-green-soft' : 'bg-white'}`}
            >
              Casual
            </button>
            <button
              type="button"
              onClick={() => setGameType('Elo')}
              className={`border-l border-border py-3 font-semibold text-ink ${gameType === 'Elo' ? 'bg-green-soft' : 'bg-white'}`}
            >
              ELO
            </button>
          </div>

          {/* Range line only matters for ELO games. */}
          {gameType === 'Elo' && (
            <div className="flex items-center justify-between mt-2">
              <p className="text-sm font-bold text-ink">ELO: {eloBand}</p>
              <p className="text-sm text-ink-muted">Automatic range based on your ELO</p>
            </div>
          )}
        </div>

        {/* Two on/off options, each a bordered row with a switch on the right. */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3.5">
            <span className="font-semibold text-ink">I’m bringing a roundnet set</span>
            <Toggle checked={bringingSet} onChange={setBringingSet} />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3.5">
            <span className="flex items-center gap-2 font-semibold text-ink">
              Premium profiles only
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">★ PRO</span>
            </span>
            <Toggle checked={premiumOnly} onChange={setPremiumOnly} />
          </div>
        </div>

        {/* Share phone number — a plain checkbox. Wrapping it in the <label>
            makes the text clickable too. accent-green-dark colors the tick. */}
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={shareNumber}
            onChange={(e) => setShareNumber(e.target.checked)}
            className="h-5 w-5 rounded accent-green-dark cursor-pointer"
          />
          <span className="text-ink">Share my phone number with other players in the same game</span>
        </label>

      </form>
    </Modal>
  )
}
