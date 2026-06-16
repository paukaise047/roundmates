import { useState, useEffect } from 'react'
import Modal from '../../ui/Modal'
import RoundCard from './RoundCard'
import { API_BASE_URL } from '../../../config'

// Popup where the 4 players of a finished game type in the score(s).
// A game can have several "rounds" (sets), so the user can add more rounds.
// This component owns the state (the list of rounds) and hands each round to a
// RoundCard to display. Saving to the backend comes later.
// `players` is the list of the game's players so the dropdowns can show real
// names; `open`/`onClose` control the shared Modal.

// One fresh, empty round. Each round = who played on each team + the score.
function emptyRound() {
  return { aPlayer1: '', aPlayer2: '', bPlayer1: '', bPlayer2: '', scoreA: '', scoreB: '' }
}

// `isHost` controls which view the modal shows:
//   true  → host can edit scores, add rounds, save draft or submit
//   false → non-host sees read-only scores and can confirm or decline each round
export default function EnterResultsModal({ open, onClose, players = [], subtitle, isHost = true, gameId }) {
  // The list of rounds. We start with a single empty round.
  const [rounds, setRounds] = useState([emptyRound()])

  // When the modal opens, load any rounds the host already saved.
  // If there are none yet (empty array), keep the default empty round.
  useEffect(() => {
    if (!open || !gameId) return
    async function loadRounds() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/games/${gameId}/rounds`, { credentials: 'include' })
        if (!res.ok) return
        const data = await res.json()
        if (data.length > 0) setRounds(data)
      } catch {
        // If loading fails, just show the empty round — no crash.
      }
    }
    loadRounds()
  }, [open, gameId])

  // Non-host only: one confirmation status per round index.
  // Values: 'confirmed', 'declined', or null (not yet chosen).
  const [confirmations, setConfirmations] = useState({})

  // Add one more empty round to the end of the list.
  function addRound() {
    setRounds([...rounds, emptyRound()])
  }

  // Remove the round at the given position. .filter keeps every round whose
  // index is NOT the one we want to drop.
  function removeRound(index) {
    setRounds(rounds.filter((_, i) => i !== index))
  }

  // Change one field (e.g. scoreA) of one round. We copy the rounds array,
  // copy the one round, overwrite the single field, then save it back.
  function updateRound(index, field, value) {
    const next = [...rounds]
    next[index] = { ...next[index], [field]: value }
    setRounds(next)
  }

  // Non-host: set the confirmation status for one round.
  function setConfirmation(index, status) {
    setConfirmations({ ...confirmations, [index]: status })
  }

  // Send rounds to the backend. isDraft=true means "Save draft", false means "Enter results".
  // The frontend stores rounds as { aPlayer1, aPlayer2, bPlayer1, bPlayer2, scoreA, scoreB }.
  // The API expects { roundNumber, teamA: [id, id], teamB: [id, id], scoreTeamA, scoreTeamB }.
  async function saveToBackend(isDraft) {
    const body = {
      isDraft,
      rounds: rounds.map((round, index) => ({
        roundNumber: index + 1,
        teamA: [round.aPlayer1, round.aPlayer2],
        teamB: [round.bPlayer1, round.bPlayer2],
        scoreTeamA: Number(round.scoreA),
        scoreTeamB: Number(round.scoreB),
      })),
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/games/${gameId}/rounds`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error('Failed')
      onClose()
    } catch {
      alert('Could not save rounds. Please try again.')
    }
  }

  // Host footer: save draft or submit all rounds.
  // Non-host footer: confirm draft (partial) or confirm all results.
  const footer = (
    <div className="flex justify-end gap-3">
      <button
        onClick={onClose}
        className="text-sm font-semibold py-2 px-5 rounded-full text-ink hover:bg-green-soft cursor-pointer"
      >
        Cancel
      </button>
      {isHost ? (
        <>
          <button onClick={() => saveToBackend(true)} className="text-sm font-semibold py-2 px-5 rounded-full bg-white border border-border text-ink hover:bg-green-soft cursor-pointer">
            Save draft
          </button>
          <button onClick={() => saveToBackend(false)} className="text-sm font-semibold py-2 px-5 rounded-full bg-green-dark text-white hover:opacity-90 cursor-pointer">
            Enter results →
          </button>
        </>
      ) : (
        <>
          <button className="text-sm font-semibold py-2 px-5 rounded-full bg-white border border-border text-ink hover:bg-green-soft cursor-pointer">
            Confirm draft
          </button>
          <button className="text-sm font-semibold py-2 px-5 rounded-full bg-green-dark text-white hover:opacity-90 cursor-pointer">
            Confirm results →
          </button>
        </>
      )}
    </div>
  )

  return (
    <Modal open={open} onClose={onClose} category="Match result" title={isHost ? 'Enter results' : 'Confirm results'} subtitle={subtitle} footer={footer}>
      <div className="flex flex-col gap-4">
        {rounds.map((round, index) => (
          <RoundCard
            key={index}
            round={round}
            roundNumber={index + 1}
            players={players}
            onChange={(field, value) => updateRound(index, field, value)}
            onRemove={() => removeRound(index)}
            readOnly={!isHost}
            confirmation={confirmations[index] ?? null}
            onConfirm={() => setConfirmation(index, 'confirmed')}
            onDecline={() => setConfirmation(index, 'declined')}
          />
        ))}

        {/* Host only: button to add another round. */}
        {isHost && (
          <button
            onClick={addRound}
            className="h-10 rounded-lg border-2 border-dashed border-green/40 text-[13px] font-semibold text-green-dark hover:bg-green-soft cursor-pointer"
          >
            + Add round
          </button>
        )}

        <p className="text-xs text-ink-muted">
          Results only count when all 4 players submit the same scores.
        </p>
      </div>
    </Modal>
  )
}
