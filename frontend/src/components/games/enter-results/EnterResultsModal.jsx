import { useState, useEffect } from "react";
import Modal from "../../ui/Modal";
import RoundCard from "./RoundCard";
import { API_BASE_URL } from "../../../config";

// Popup where the 4 players of a finished game type in the score(s).
// A game can have several "rounds" (sets), so the user can add more rounds.
// This component owns the state (the list of rounds) and hands each round to a
// RoundCard to display. Saving to the backend comes later.
// `players` is the list of the game's players so the dropdowns can show real
// names; `open`/`onClose` control the shared Modal.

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
// API round to the form fields (dropdowns + inputs) AND keeps the non-host's own
// response (myResponse). Used everywhere we load rounds, so the
// "you disputed" state survives reopening the modal.
function mapApiRound(r) {
  return {
    id: r.id,
    isDraft: r.isDraft,
    status: r.status,
    myResponse: r.myResponse,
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
//   false → non-host sees read-only scores and can confirm or decline each round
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

  // Non-host only: toggle this round's dispute. If the player has NOT disputed
  // yet we send isConfirmed:false (dispute). If they already disputed
  // (currentResponse === false) we send isConfirmed:true to undo it, in case
  // they tapped by accident. Then we reload so the UI reflects the new state.
  async function toggleDispute(roundId, currentResponse) {
    const isConfirmed = currentResponse === false;
    try {
      const res = await fetch(`${API_BASE_URL}/api/rounds/${roundId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isConfirmed }),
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

  // Host has submitted the results once any round is no longer a draft. After
  // that the results are final — the host can no longer edit or re-submit.
  const hostSubmitted = isHost && rounds.some((r) => r.isDraft === false);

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

  // The host is "waiting" while any round is still in its 24 h review window
  // (submitted, isDraft: false, status Pending). In that state the host cannot
  // edit — a disputed round only becomes correctable after its window closes.
  const hostIsWaiting =
    isHost &&
    rounds.length > 0 &&
    rounds.some((r) => !r.isDraft && r.status === "Pending");

  // Non-host sees this banner while the host hasn't submitted yet:
  // either no rounds from the API exist yet (!r.id = default empty round)
  // or the host only saved a draft (r.isDraft = true).
  // loadingRounds guards against the flash: don't show it while fetching.
  const hostIsEditing =
    !isHost && !loadingRounds && rounds.every((r) => !r.id || r.isDraft);

  // Host footer: save draft or submit all rounds. Only shown before the host
  // has submitted — once results are final there is nothing left to save.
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
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      category="Match result"
      title={
        isHost
          ? hostIsWaiting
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
        {/*Host: editing results */}
        {hostIsEditing && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 text-sm text-blue-700">
            The host is entering the results.
          </div>
        )}

        {rounds.map((round, index) => {
          const error = isHost ? getRoundError(round) : null;
          return (
            <div key={index}>
              <RoundCard
                round={round}
                roundNumber={round.roundNumber ?? index + 1}
                players={players}
                onChange={(field, value) => updateRound(index, field, value)}
                onRemove={() => removeRound(index)}
                readOnly={!isHost}
                disabled={hostSubmitted}
                isDraft={round.isDraft}
                status={round.status}
                myResponse={round.myResponse}
                onDecline={() => toggleDispute(round.id, round.myResponse)}
              />
              {error && (
                <p className="text-xs text-red-600 mt-1 ml-1">{error}</p>
              )}
            </div>
          );
        })}

        {/* Host only: "Add round" is only available before the results are
            submitted — afterwards the results are final. */}
        {isHost &&
          !hostSubmitted && (
            <button
              onClick={addRound}
              className="h-10 rounded-lg border-2 border-dashed border-green/40 text-[13px] font-semibold text-green-dark hover:bg-green-soft cursor-pointer"
            >
              + Add round
            </button>
          )}

        <p className="text-xs text-ink-muted">
          {isHost
            ? "Results only count when all 4 players submit the same scores."
            : "Results are auto-confirmed after 24 h. Dispute now if something is wrong."}
        </p>
      </div>
    </Modal>
  );
}
