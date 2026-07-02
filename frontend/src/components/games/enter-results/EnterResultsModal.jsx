import { useState, useEffect } from "react";
import Modal from "../../ui/Modal";
import RoundCard from "./RoundCard";
import { API_BASE_URL } from "../../../config";

// Popup where the players of a finished game type in the score(s).
// A game can have several "rounds" (sets), so the host can add more rounds.
// This component owns the state (the list of rounds) and hands each round to a
// RoundCard to display. `players` is the list of the game's players so the
// dropdowns can show real names; `open`/`onClose` control the shared Modal.

// One fresh, empty round. Each round = who played on each team + the score.
function emptyRound() {
  return {
    aPlayer1: "",
    aPlayer2: "",
    bPlayer1: "",
    bPlayer2: "",
    scoreA: "",
    scoreB: "",
  };
}

// The API returns rounds in a different shape than the form uses. This maps one
// API round to the form fields (dropdowns + inputs) AND keeps the round's phase,
// the current user's own response, and the list of disputes (shown to everyone).
function mapApiRound(r) {
  return {
    id: r.id,
    phase: r.phase,
    myResponse: r.myResponse,
    disputes: r.disputes ?? [],
    roundNumber: r.roundNumber,
    aPlayer1: r.teamA?.[0]?.id ?? "",
    aPlayer2: r.teamA?.[1]?.id ?? "",
    bPlayer1: r.teamB?.[0]?.id ?? "",
    bPlayer2: r.teamB?.[1]?.id ?? "",
    scoreA: r.scoreTeamA ?? "",
    scoreB: r.scoreTeamB ?? "",
  };
}

// `isHost` controls which view the modal shows:
//   true  → host can edit scores, add rounds, save draft or submit
//   false → non-host sees read-only scores and can confirm or dispute each round
export default function EnterResultsModal({
  open,
  onClose,
  players,
  subtitle,
  isHost,
  gameId,
}) {
  // The list of rounds. We start with a single empty round.
  const [rounds, setRounds] = useState([emptyRound()]);
  // True while the initial fetch is in flight. Prevents banners from flashing
  // the wrong state before the real rounds arrive from the API.
  const [loadingRounds, setLoadingRounds] = useState(true);

  // When the modal opens, load any rounds the host already saved.
  // If there are none yet (empty array), keep the default empty round.
  useEffect(() => {
    setLoadingRounds(true);
    async function loadRounds() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/games/${gameId}/rounds`, {
          credentials: "include",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.length > 0) {
          setRounds(data.map(mapApiRound));
        }
      } catch {
        // If loading fails, just show the empty round — no crash.
      } finally {
        setLoadingRounds(false);
      }
    }
    loadRounds();
  }, [open, gameId]);

  // Non-host only: send a confirm or a dispute for a round. A dispute carries a
  // proposed score + optional comment. After saving we reload so the UI (and the
  // list of proposals shown to everyone) reflects the new state.
  async function respondToRound(roundId, isConfirmed, proposal) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/rounds/${roundId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isConfirmed, ...proposal }),
      });
      if (!res.ok) throw new Error("Failed");
      const updated = await fetch(
        `${API_BASE_URL}/api/games/${gameId}/rounds`,
        { credentials: "include" },
      );
      if (updated.ok) {
        const data = await updated.json();
        if (data.length > 0) {
          setRounds(data.map(mapApiRound));
        }
      }
    } catch {
      alert("Could not update this round. Please try again.");
    }
  }

  // Add one more empty round to the end of the list.
  function addRound() {
    setRounds([...rounds, emptyRound()]);
  }

  // Remove the round at the given position. .filter keeps every round whose
  // index is NOT the one we want to drop.
  function removeRound(index) {
    setRounds(rounds.filter((_, i) => i !== index));
  }

  // Change one field (e.g. scoreA) of one round. We copy the rounds array,
  // copy the one round, overwrite the single field, then save it back.
  function updateRound(index, field, value) {
    const next = [...rounds];
    next[index] = { ...next[index], [field]: value };
    setRounds(next);
  }

  // Send rounds to the backend. isDraft=true means "Save draft", false means "Enter results".
  // The frontend stores rounds as { aPlayer1, aPlayer2, bPlayer1, bPlayer2, scoreA, scoreB }.
  // The API expects { roundNumber, teamA: [id, id], teamB: [id, id], scoreTeamA, scoreTeamB }.
  async function saveToBackend(isDraft) {
    const body = {
      isDraft,
      rounds: rounds.map((round, index) => ({
        roundNumber: round.roundNumber ?? index + 1,
        teamA: [round.aPlayer1, round.aPlayer2],
        teamB: [round.bPlayer1, round.bPlayer2],
        scoreTeamA: Number(round.scoreA),
        scoreTeamB: Number(round.scoreB),
      })),
    };
    try {
      const res = await fetch(`${API_BASE_URL}/api/games/${gameId}/rounds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed");
      onClose();
    } catch {
      alert("Could not save rounds. Please try again.");
    }
  }

  // Host has submitted once any round has left the Draft phase. A round the host
  // may still edit is a Draft, a Disputed round (being corrected), or a brand-new
  // unsaved round.
  const hostSubmitted = isHost && rounds.some((r) => r.phase && r.phase !== "Draft");
  function hostCanEditRound(round) {
    return !round.id || round.phase === "Draft" || round.phase === "Disputed";
  }

  // Spikeball score validation: checks if a single round's scores are valid.
  // Rules: no ties, someone must reach 21, and if > 21 the gap must be exactly 2.
  function isRoundValid(round) {
    const a = Number(round.scoreA);
    const b = Number(round.scoreB);
    if (round.scoreA === '' || round.scoreB === '') return false;
    if (a < 0 || b < 0) return false;
    if (a === b) return false;
    const maxScore = Math.max(a, b);
    const minScore = Math.min(a, b);
    if (maxScore < 21) return false;
    if (maxScore === 21) return minScore <= 19;
    return maxScore - minScore === 2;
  }

  // All players must be selected and all scores must follow Spikeball rules.
  const allRoundsValid = rounds.every((round) => {
    const playersChosen = round.aPlayer1 && round.aPlayer2 && round.bPlayer1 && round.bPlayer2;
    return playersChosen && isRoundValid(round);
  });

  // Returns an error string for a single round, or null if valid.
  function getRoundError(round) {
    const a = Number(round.scoreA);
    const b = Number(round.scoreB);
    if (round.scoreA === '' || round.scoreB === '') return null;
    if (a === 0 && b === 0) return null;
    if (a < 0 || b < 0) return 'Scores cannot be negative.';
    if (a === b) return 'Scores cannot be tied.';
    const maxScore = Math.max(a, b);
    const minScore = Math.min(a, b);
    if (maxScore < 21) return 'At least one team must reach 21.';
    if (maxScore === 21 && minScore > 19) return 'At 21 the gap must be at least 2.';
    if (maxScore > 21 && (maxScore - minScore) !== 2) return 'Above 21 the gap must be exactly 2.';
    return null;
  }

  // Waiting: a review window (first or second) is open, so the host can't edit.
  const hostIsWaiting =
    isHost &&
    rounds.some((r) => r.phase === "Review" || r.phase === "Recheck");

  // Correcting: at least one round was disputed and can now be re-entered. In
  // this view the host can also add a round a player said was missing.
  const hostCorrecting = isHost && rounds.some((r) => r.phase === "Disputed");

  // Non-host sees this banner while the host is still drafting: either no rounds
  // exist yet (!r.id = default empty round) or every round is still a Draft.
  // loadingRounds guards against the flash: don't show it while fetching.
  const hostIsEditing =
    !isHost && !loadingRounds && rounds.every((r) => !r.id || r.phase === "Draft");

  // Host footer: while drafting, Save draft / Enter results. While correcting a
  // disputed round, a single Re-submit button. Otherwise (waiting/done) nothing.
  const footer = (
    <div className="flex justify-end gap-3">
      {isHost && !hostSubmitted && (
        <>
          <button
            onClick={onClose}
            className="text-sm font-semibold py-2 px-5 rounded-full text-ink hover:bg-green-soft cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => saveToBackend(true)}
            className="text-sm font-semibold py-2 px-5 rounded-full bg-white border border-border text-ink hover:bg-green-soft cursor-pointer"
          >
            Save draft
          </button>
          <button
            onClick={() => saveToBackend(false)}
            disabled={!allRoundsValid}
            className={`text-sm font-semibold py-2 px-5 rounded-full text-white ${
              allRoundsValid
                ? 'bg-green-dark hover:opacity-90 cursor-pointer'
                : 'bg-green-dark/40 cursor-not-allowed'
            }`}
          >
            Enter results →
          </button>
        </>
      )}
      {isHost && hostCorrecting && (
        <>
          <button
            onClick={onClose}
            className="text-sm font-semibold py-2 px-5 rounded-full text-ink hover:bg-green-soft cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => saveToBackend(false)}
            disabled={!allRoundsValid}
            className={`text-sm font-semibold py-2 px-5 rounded-full text-white ${
              allRoundsValid
                ? 'bg-green-dark hover:opacity-90 cursor-pointer'
                : 'bg-green-dark/40 cursor-not-allowed'
            }`}
          >
            Re-submit results →
          </button>
        </>
      )}
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      category="Match result"
      title={
        isHost
          ? hostCorrecting
            ? "Correct disputed rounds"
            : hostIsWaiting
              ? "Waiting for responses"
              : "Enter results"
          : "Review results"
      }
      subtitle={subtitle}
      footer={footer}
    >
      <div className="flex flex-col gap-4">
        {/* Host: waiting for non-hosts to respond. */}
        {hostIsWaiting && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2 text-sm text-amber-700">
            Your results have been submitted. Players have 24 h to dispute.
            Anything not disputed is confirmed automatically.
          </div>
        )}
        {/* Host: some rounds were disputed. Correct them, or add a round a player
            said was missing (they can note that in their dispute comment). */}
        {hostCorrecting && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2 text-sm text-red-700">
            Some rounds were disputed. See each player's proposed score below,
            then correct the score (or add a missing round) and re-submit.
          </div>
        )}
        {/* Non-host: the host is still entering the results. */}
        {hostIsEditing && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 text-sm text-blue-700">
            The host is entering the results.
          </div>
        )}

        {rounds.map((round, index) => {
          const error = isHost ? getRoundError(round) : null;
          // Host can only edit drafts and disputed rounds; everything else is
          // locked. Non-host inputs are always read-only.
          const roundDisabled = isHost ? !hostCanEditRound(round) : true;
          return (
            <div key={index}>
              <RoundCard
                round={round}
                roundNumber={round.roundNumber ?? index + 1}
                players={players}
                onChange={(field, value) => updateRound(index, field, value)}
                onRemove={() => removeRound(index)}
                readOnly={!isHost}
                disabled={roundDisabled}
                phase={round.phase}
                myResponse={round.myResponse}
                disputes={round.disputes}
                onRespond={(isConfirmed, proposal) =>
                  respondToRound(round.id, isConfirmed, proposal)
                }
              />
              {error && (
                <p className="text-xs text-red-600 mt-1 ml-1">{error}</p>
              )}
            </div>
          );
        })}

        {/* Host only: "Add round" while drafting, and again while correcting a
            dispute so the host can add a round a player said was missing. */}
        {isHost && (!hostSubmitted || hostCorrecting) && (
          <button
            onClick={addRound}
            className="h-10 rounded-lg border-2 border-dashed border-green/40 text-[13px] font-semibold text-green-dark hover:bg-green-soft cursor-pointer"
          >
            + Add round
          </button>
        )}

        <p className="text-xs text-ink-muted">
          {isHost
            ? "Results only count when all 4 players agree. A disputed round can be corrected once."
            : "Anything you don't dispute is auto-confirmed after 24 h. To dispute, propose the correct score."}
        </p>
      </div>
    </Modal>
  );
}
