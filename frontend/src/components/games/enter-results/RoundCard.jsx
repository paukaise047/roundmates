import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import PlayerSelect from './PlayerSelect'
import { validateSpikeballScore } from '../../../lib/validators'

// One round (set) inside the Enter-results modal.
// Props:
//   round        — this round's data { aPlayer1, aPlayer2, bPlayer1, bPlayer2, scoreA, scoreB }
//   roundNumber  — the number shown in the header ("Round 1")
//   players      — the list of players for the dropdowns
//   onChange     — called with (field, value) when any field changes (host only)
//   onRemove     — called when the trash button is clicked (host only)
//   readOnly     — true for non-host: inputs are disabled, a Dispute button is shown instead of trash
//   phase        — the round's lifecycle phase (Draft/Review/Disputed/Recheck/Confirmed/Unresolved)
//   myResponse   — the current user's own response: false = they disputed, true/null = not
//   disputes     — every dispute on this round { firstName, proposedScoreTeamA, proposedScoreTeamB, comment }, shown to all
//   onRespond    — called as onRespond(isConfirmed, proposal?) to confirm or dispute (non-host)

// Label under a team's score field. If both of the team's players are picked
// we show their first names ("Jonas & Tim"); otherwise a fallback ("Team A").
// Removes everything except digits 0-9, so score fields can never end up with
// letters, minus signs, or decimal points — just whole numbers.
// \D means "any character that is NOT a digit"; replace with '' deletes it.
function toDigitsOnly(value) {
  return value.replace(/\D/g, '')
}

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

export default function RoundCard({ round, roundNumber, players, onChange, onRemove, readOnly, disabled, phase, myResponse, disputes = [], wasCorrected, onRespond }) {
  // All 4 chosen player IDs — used to prevent picking the same player twice.
  const chosen = [round.aPlayer1, round.aPlayer2, round.bPlayer1, round.bPlayer2]

  // Non-host dispute form: whether it's open, plus the proposed score + comment.
  const [showForm, setShowForm] = useState(false)
  const [propA, setPropA] = useState('')
  const [propB, setPropB] = useState('')
  const [comment, setComment] = useState('')

  // The review window is open while the round is in 'Review' or 'Recheck'.
  const windowOpen = phase === 'Review' || phase === 'Recheck'

  // For a given slot, return only the players not already picked in another slot.
  function availablePlayers(ownValue) {
    return players.filter((p) => p.id === ownValue || !chosen.includes(p.id))
  }

  // Open the dispute form, prefilled with the host's score as a starting point.
  function openForm() {
    setPropA(round.scoreA)
    setPropB(round.scoreB)
    setComment('')
    setShowForm(true)
  }

  // True once the proposed score is a valid Spikeball score AND differs from
  // the current result — proposing the same score wouldn't be a dispute.
  function proposalValid() {
    return isValidSpikeballScore() && !matchesCurrentScore()
  }

  // Spikeball score validation only (same rules as the host form).
  function isValidSpikeballScore() {
    return validateSpikeballScore(propA, propB) === null
  }

  // Is the proposed score identical to the round's current (disputed) score?
  function matchesCurrentScore() {
    if (propA === '' || propB === '') return false
    return Number(propA) === Number(round.scoreA) && Number(propB) === Number(round.scoreB)
  }

  // Error text for the dispute form, or null if there's nothing to show yet.
  // Stays quiet while a field is still empty, same as the host's form, so the
  // error doesn't flash before the player has typed both numbers. Checks
  // "same as current score" first since that's a more specific, more useful
  // message than the generic Spikeball rule it would otherwise fail on (a
  // valid current score is, after all, a valid score).
  function proposalError() {
    if (propA === '' || propB === '') return null
    if (matchesCurrentScore()) {
      return "That's the current result. Propose a different score to dispute it."
    }
    return validateSpikeballScore(propA, propB)
  }

  // Send the dispute with the proposed score + comment, then close the form.
  function submitDispute() {
    onRespond(false, {
      proposedScoreTeamA: Number(propA),
      proposedScoreTeamB: Number(propB),
      comment: comment.trim(),
    })
    setShowForm(false)
  }

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      {/* Round header: "Round 1" + trash icon (host) or Confirm/Decline buttons (non-host). */}
      <div className="flex items-center justify-between bg-page px-3 py-1.5 sm:px-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold tracking-wide text-ink-muted">
            Round {roundNumber}
          </span>
          {/* Recheck only: tells non-hosts (and the host, as confirmation)
              whether the host actually changed the score after the dispute,
              or resubmitted it unchanged. wasCorrected is null for every
              other phase and for rounds that were never disputed. */}
          {phase === 'Recheck' && wasCorrected != null && (
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                wasCorrected
                  ? 'bg-green-soft text-green-dark'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {wasCorrected ? 'Host corrected the score' : 'Host kept the score'}
            </span>
          )}
        </div>
        {readOnly ? (
          // Non-host: a status badge, their own dispute state, or a Dispute button
          // while the review window is open.
          phase === 'Confirmed' ? (
            <span className="text-xs font-semibold text-green-700">✓ Confirmed</span>
          ) : phase === 'Unresolved' ? (
            <span className="text-xs font-semibold text-red-700">✗ Unresolved</span>
          ) : phase === 'Disputed' ? (
            <span className="text-xs font-semibold text-amber-700">Awaiting host</span>
          ) : !windowOpen ? null : myResponse === false ? (
            <button
              onClick={() => onRespond(true)}
              title="Tap to undo your dispute"
              className="text-xs font-semibold py-1 px-2 sm:px-3 rounded-full border border-loss text-loss hover:bg-red-50 cursor-pointer"
            >
              ✗ Undo dispute
            </button>
          ) : phase === 'Recheck' ? (
            // Second window: simple dispute button, no score proposal.
            <button
              onClick={() => onRespond(false, {})}
              className="text-xs font-semibold py-1 px-2 sm:px-3 rounded-full border border-loss text-loss hover:bg-red-50 cursor-pointer"
            >
              Dispute
            </button>
          ) : (
            <button
              onClick={openForm}
              className="text-xs font-semibold py-1 px-2 sm:px-3 rounded-full border border-loss text-loss hover:bg-red-50 cursor-pointer"
            >
              Dispute
            </button>
          )
        ) : (
          // Host: trash button while the round can still be edited. Once it's
          // locked in, show the same status badge a non-host sees instead of
          // just hiding the trash icon — the host can't change it either way,
          // so they should be told why (settled vs still waiting on players).
          disabled ? (
            phase === 'Confirmed' ? (
              <span className="text-xs font-semibold text-green-700">✓ Confirmed</span>
            ) : phase === 'Unresolved' ? (
              <span className="text-xs font-semibold text-red-700">✗ Unresolved</span>
            ) : null
          ) : (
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
      <div className="px-3 py-3 sm:px-4 sm:py-4">
        <div className="flex flex-col gap-3 mb-3 sm:flex-row sm:items-center sm:gap-3">
          <p className="shrink-0 text-[13px] font-semibold text-green-dark sm:w-16">Team A</p>
          <div className="flex-1 grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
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

        <div className="flex flex-col gap-3 mb-4 sm:flex-row sm:items-center sm:gap-3">
          <p className="shrink-0 text-[13px] font-semibold text-amber-600 sm:w-16">Team B</p>
          <div className="flex-1 grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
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
              type="text"
              inputMode="numeric"
              value={round.scoreA}
              onChange={(event) => onChange('scoreA', toDigitsOnly(event.target.value))}
              disabled={readOnly || disabled}
              className={`w-full h-10 rounded-lg text-center text-xl font-bold text-ink outline-none ${
                readOnly || disabled ? 'bg-[#f0f0f0] text-ink-muted cursor-not-allowed' : 'bg-page'
              }`}
            />
            <p className="text-[11px] text-ink-muted text-center mt-1">
              {teamLabel(round, players, 'a')}
            </p>
          </div>
          <span className="text-ink-muted mt-2.5">–</span>
          <div className="flex-1">
            <input
              type="text"
              inputMode="numeric"
              value={round.scoreB}
              onChange={(event) => onChange('scoreB', toDigitsOnly(event.target.value))}
              disabled={readOnly || disabled}
              className={`w-full h-10 rounded-lg text-center text-xl font-bold text-ink outline-none ${
                readOnly || disabled ? 'bg-[#f0f0f0] text-ink-muted cursor-not-allowed' : 'bg-page'
              }`}
            />
            <p className="text-[11px] text-ink-muted text-center mt-1">
              {teamLabel(round, players, 'b')}
            </p>
          </div>
        </div>

        {/* Everyone sees the proposed changes: who suggested what, and why.
            Only shown when the dispute actually includes a score proposal
            (Recheck disputes have no proposal). */}
        {disputes.some((d) => d.proposedScoreTeamA != null) && (
          <div className="mt-4 flex flex-col gap-2">
            {disputes
              .filter((d) => d.proposedScoreTeamA != null)
              .map((d, i) => (
              <div key={i} className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-red-700">{d.firstName}</span>
                    <span className="text-ink-muted"> proposes </span>
                    <span className="font-semibold text-ink">
                      {d.proposedScoreTeamA} – {d.proposedScoreTeamB}
                    </span>
                  </div>
                  {/* Host, while this round is still editable: fill the score
                      inputs with this proposal instead of typing it by hand. */}
                  {!readOnly && !disabled && (
                    <button
                      onClick={() => {
                        onChange('scoreA', String(d.proposedScoreTeamA))
                        onChange('scoreB', String(d.proposedScoreTeamB))
                      }}
                      className="shrink-0 text-xs font-semibold py-1 px-2 rounded-full border border-red-300 text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      Use this
                    </button>
                  )}
                </div>
                {d.comment && (
                  <p className="text-ink-muted mt-0.5">“{d.comment}”</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Non-host dispute form: propose a corrected score + optional reason. */}
        {readOnly && windowOpen && showForm && (
          <div className="mt-4 border-t border-border pt-4 flex flex-col gap-3">
            <p className="text-[13px] font-semibold text-ink">Propose the correct score</p>
            <div className="flex items-center gap-3">
              <input
                type="text"
                inputMode="numeric"
                value={propA}
                onChange={(e) => setPropA(toDigitsOnly(e.target.value))}
                className="flex-1 h-10 rounded-lg text-center text-xl font-bold bg-page outline-none"
              />
              <span className="text-ink-muted">–</span>
              <input
                type="text"
                inputMode="numeric"
                value={propB}
                onChange={(e) => setPropB(toDigitsOnly(e.target.value))}
                className="flex-1 h-10 rounded-lg text-center text-xl font-bold bg-page outline-none"
              />
            </div>
            {proposalError() && (
              <p className="text-xs text-loss">{proposalError()}</p>
            )}
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Add a reason (optional)"
              rows={2}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowForm(false)}
                className="text-xs font-semibold py-1.5 px-4 rounded-full text-ink hover:bg-green-soft cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={submitDispute}
                disabled={!proposalValid()}
                className={`text-xs font-semibold py-1.5 px-4 rounded-full text-white ${
                  proposalValid()
                    ? 'bg-loss hover:opacity-90 cursor-pointer'
                    : 'bg-loss/40 cursor-not-allowed'
                }`}
              >
                Submit dispute
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}