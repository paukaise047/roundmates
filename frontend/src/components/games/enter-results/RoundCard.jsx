import { Trash2 } from 'lucide-react'
import PlayerSelect from './PlayerSelect'

// One round (set) inside the Enter-results modal.
// Props:
//   round        — this round's data { aPlayer1, aPlayer2, bPlayer1, bPlayer2, scoreA, scoreB }
//   roundNumber  — the number shown in the header ("Round 1")
//   players      — the list of players for the dropdowns
//   onChange     — called with (field, value) when any field changes (host only)
//   onRemove     — called when the trash button is clicked (host only)
//   readOnly     — true for non-host: inputs are disabled, a Dispute button is shown instead of trash
//   disputeCount — how often this round was disputed; > 0 means the host corrected it after a dispute
//   myResponse   — the current user's own response: false = they disputed, true/null = not
//   onDecline    — called when the non-host clicks Dispute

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

export default function RoundCard({ round, roundNumber, players, onChange, onRemove, readOnly, disabled, isDraft, status, disputeCount, myResponse, onDecline }) {
  // All 4 chosen player IDs — used to prevent picking the same player twice.
  const chosen = [round.aPlayer1, round.aPlayer2, round.bPlayer1, round.bPlayer2]

  // For a given slot, return only the players not already picked in another slot.
  function availablePlayers(ownValue) {
    return players.filter((p) => p.id === ownValue || !chosen.includes(p.id))
  }

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      {/* Round header: "Round 1" + trash icon (host) or Confirm/Decline buttons (non-host). */}
      <div className="flex items-center justify-between bg-[#f8faf9] px-4 py-1.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold tracking-wide text-ink-muted">
            Round {roundNumber}
          </span>
          {/* Show a badge when a round has been disputed so the host knows to correct it. */}
          {status === 'Disputed' && (
            <span className="bg-red-100 text-red-700 text-[10px] font-semibold px-2 py-0.5 rounded-full">
              ⚠ Correct disputed results
            </span>
          )}
          {status === 'Confirmed' && (
            <span className="bg-green-100 text-green-700 text-[10px] font-semibold px-2 py-0.5 rounded-full">
              Confirmed
            </span>
          )}
          {/* Non-host hint: the host re-entered scores after a dispute, so the
              player should look again. disputeCount > 0 means "corrected".
              Hide it once the player has reacted (myResponse === false), so it
              doesn't linger after they dispute the corrected round. */}
          {readOnly && status === 'Pending' && disputeCount > 0 && myResponse !== false && (
            <span className="bg-amber-100 text-amber-700 text-[10px] font-semibold px-2 py-0.5 rounded-full">
              Host updated after dispute. Please review
            </span>
          )}
        </div>
        {readOnly ? (
          // Non-host: show status badge, their own "you disputed" state, or a
          // Dispute button while the round is still in its review window.
          status === 'Confirmed' ? (
            <span className="text-xs font-semibold text-green-700">✓ Confirmed</span>
          ) : status === 'Disputed' ? (
            <span className="text-xs font-semibold text-red-700">✗ Disputed</span>
          ) : isDraft ? null : myResponse === false ? (
            <button
              onClick={onDecline}
              title="Tap to undo your dispute"
              className="text-xs font-semibold py-1 px-3 rounded-full border border-loss text-loss hover:bg-red-50 cursor-pointer"
            >
              ✗ Disputed
            </button>
          ) : (
            <button
              onClick={onDecline}
              className="text-xs font-semibold py-1 px-3 rounded-full border border-loss text-loss hover:bg-red-50 cursor-pointer"
            >
              Dispute
            </button>
          )
        ) : (
          // Host: trash button to remove the round. Hidden when disabled (waiting state).
          disabled ? null : (
          <button
            onClick={onRemove}
            className="text-ink-muted hover:text-loss cursor-pointer"
          >
            <Trash2 size={15} />
          </button>
          )
        )}
      </div>

      {/* Body: team labels, the 4 player dropdowns, and the two scores. */}
      <div className="px-4 py-4">
        <div className="flex items-center gap-3 mb-3">
          <p className="w-16 shrink-0 text-[13px] font-semibold text-green-dark">Team A</p>
          <div className="flex-1 grid grid-cols-2 gap-3">
            <PlayerSelect
              value={round.aPlayer1}
              onChange={(value) => onChange('aPlayer1', value)}
              players={availablePlayers(round.aPlayer1)}
              tone="a"
              disabled={readOnly || disabled}
            />
            <PlayerSelect
              value={round.aPlayer2}
              onChange={(value) => onChange('aPlayer2', value)}
              players={availablePlayers(round.aPlayer2)}
              tone="a"
              disabled={readOnly || disabled}
            />
          </div>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <p className="w-16 shrink-0 text-[13px] font-semibold text-[#d97706]">Team B</p>
          <div className="flex-1 grid grid-cols-2 gap-3">
            <PlayerSelect
              value={round.bPlayer1}
              onChange={(value) => onChange('bPlayer1', value)}
              players={availablePlayers(round.bPlayer1)}
              tone="b"
              disabled={readOnly || disabled}
            />
            <PlayerSelect
              value={round.bPlayer2}
              onChange={(value) => onChange('bPlayer2', value)}
              players={availablePlayers(round.bPlayer2)}
              tone="b"
              disabled={readOnly || disabled}
            />
          </div>
        </div>

        {/* Two score inputs with a dash between them. Disabled for non-host or waiting state. */}
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <input
              type="number"
              value={round.scoreA}
              onChange={(event) => onChange('scoreA', event.target.value)}
              disabled={readOnly || disabled}
              className={`w-full h-10 rounded-lg text-center text-xl font-bold text-ink outline-none ${
                readOnly || disabled ? 'bg-[#f0f0f0] text-ink-muted cursor-not-allowed' : 'bg-[#f8faf9]'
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
              disabled={readOnly || disabled}
              className={`w-full h-10 rounded-lg text-center text-xl font-bold text-ink outline-none ${
                readOnly || disabled ? 'bg-[#f0f0f0] text-ink-muted cursor-not-allowed' : 'bg-[#f8faf9]'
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
