import { Trash2 } from 'lucide-react'
import PlayerSelect from './PlayerSelect'

// One round (set) inside the Enter-results modal.
// Props:
//   round        — this round's data { aPlayer1, aPlayer2, bPlayer1, bPlayer2, scoreA, scoreB }
//   roundNumber  — the number shown in the header ("Round 1")
//   players      — the list of players for the dropdowns
//   onChange     — called with (field, value) when any field changes (host only)
//   onRemove     — called when the trash button is clicked (host only)
//   readOnly     — true for non-host: inputs are disabled, Confirm/Decline shown instead of trash
//   confirmation — current non-host status for this round: 'confirmed', 'declined', or null
//   onConfirm    — called when non-host clicks Confirm
//   onDecline    — called when non-host clicks Decline

// Label under a team's score field. If both of the team's players are picked
// we show their first names ("Jonas & Tim"); otherwise a fallback ("Team A").
function teamLabel(round, players, tone) {
  const ids = tone === 'a' ? [round.aPlayer1, round.aPlayer2] : [round.bPlayer1, round.bPlayer2]
  // Turn each chosen id into that player's first name, dropping empty slots.
  const names = ids
    .map((id) => players.find((player) => player.id === id))
    .filter(Boolean)
    .map((player) => player.firstName)

  if (names.length === 2) {
    return `${names[0]} & ${names[1]}`
  }
  return tone === 'a' ? 'Team A' : 'Team B'
}

export default function RoundCard({ round, roundNumber, players, onChange, onRemove, readOnly = false, confirmation, onConfirm, onDecline }) {
  return (
    <div className="border border-border rounded-xl overflow-hidden">
      {/* Round header: "Round 1" + trash icon (host) or Confirm/Decline buttons (non-host). */}
      <div className="flex items-center justify-between bg-[#f8faf9] px-4 py-1.5">
        <span className="text-xs font-bold tracking-wide text-ink-muted">
          Round {roundNumber}
        </span>
        {readOnly ? (
          // Non-host: Confirm and Decline buttons. The active one is highlighted.
          <div className="flex gap-2">
            <button
              onClick={onConfirm}
              className={`text-xs font-semibold py-1 px-3 rounded-full cursor-pointer border ${
                confirmation === 'confirmed'
                  ? 'bg-green-dark text-white border-green-dark'
                  : 'bg-white text-ink-muted border-border hover:bg-green-soft'
              }`}
            >
              Confirm
            </button>
            <button
              onClick={onDecline}
              className={`text-xs font-semibold py-1 px-3 rounded-full cursor-pointer border ${
                confirmation === 'declined'
                  ? 'bg-loss text-white border-loss'
                  : 'bg-white text-ink-muted border-border hover:bg-red-50'
              }`}
            >
              Decline
            </button>
          </div>
        ) : (
          // Host: trash button to remove the round.
          <button
            onClick={onRemove}
            className="text-ink-muted hover:text-loss cursor-pointer"
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>

      {/* Body: team labels, the 4 player dropdowns, and the two scores. */}
      <div className="px-4 py-4">
        {/* Build the set of already-chosen IDs so each dropdown can hide the others. */}
        {(() => {
          const chosen = [round.aPlayer1, round.aPlayer2, round.bPlayer1, round.bPlayer2]
          // For a given slot, return players not chosen in any OTHER slot.
          function available(ownValue) {
            return players.filter((p) => p.id === ownValue || !chosen.includes(p.id))
          }
          return (
            <>
        <div className="flex items-center gap-3 mb-3">
          <p className="w-16 shrink-0 text-[13px] font-semibold text-green-dark">Team A</p>
          <div className="flex-1 grid grid-cols-2 gap-3">
            <PlayerSelect
              value={round.aPlayer1}
              onChange={(value) => onChange('aPlayer1', value)}
              players={available(round.aPlayer1)}
              tone="a"
              disabled={readOnly}
            />
            <PlayerSelect
              value={round.aPlayer2}
              onChange={(value) => onChange('aPlayer2', value)}
              players={available(round.aPlayer2)}
              tone="a"
              disabled={readOnly}
            />
          </div>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <p className="w-16 shrink-0 text-[13px] font-semibold text-[#d97706]">Team B</p>
          <div className="flex-1 grid grid-cols-2 gap-3">
            <PlayerSelect
              value={round.bPlayer1}
              onChange={(value) => onChange('bPlayer1', value)}
              players={available(round.bPlayer1)}
              tone="b"
              disabled={readOnly}
            />
            <PlayerSelect
              value={round.bPlayer2}
              onChange={(value) => onChange('bPlayer2', value)}
              players={available(round.bPlayer2)}
              tone="b"
              disabled={readOnly}
            />
          </div>
        </div>
            </>
          )
        })()}

        {/* Two score inputs with a dash between them. Disabled for non-host. */}
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <input
              type="number"
              value={round.scoreA}
              onChange={(event) => onChange('scoreA', event.target.value)}
              disabled={readOnly}
              className={`w-full h-10 rounded-lg text-center text-xl font-bold text-ink outline-none ${
                readOnly ? 'bg-[#f0f0f0] text-ink-muted cursor-not-allowed' : 'bg-[#f8faf9]'
              }`}
            />
            <p className="text-[11px] text-ink-muted text-center mt-1">
              {teamLabel(round, players, 'a')}
            </p>
          </div>
          <span className="text-ink-muted mt-2.5">–</span>
          <div className="flex-1">
            <input
              type="number"
              value={round.scoreB}
              onChange={(event) => onChange('scoreB', event.target.value)}
              disabled={readOnly}
              className={`w-full h-10 rounded-lg text-center text-xl font-bold text-ink outline-none ${
                readOnly ? 'bg-[#f0f0f0] text-ink-muted cursor-not-allowed' : 'bg-[#f8faf9]'
              }`}
            />
            <p className="text-[11px] text-ink-muted text-center mt-1">
              {teamLabel(round, players, 'b')}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
