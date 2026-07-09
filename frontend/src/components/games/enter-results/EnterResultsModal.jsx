import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import Modal from "../../ui/Modal";
import RoundCard from "./RoundCard";
import ConfirmSubmitModal from "./ConfirmSubmitModal";
import ReportPlayerModal from "../ReportPlayerModal";
import { useToast } from "../../../hooks/useToast";
import { useUser, useRefreshUser } from "../../../hooks/userHooks";
import { BACKEND_URL } from "../../../config";
import { validateSpikeballScore } from "../../../lib/validators";

// Popup where the players of a finished game type in the score(s).
// A game can have several "rounds" (sets), so the host can add more rounds.
// This component owns the state (the list of rounds) and hands each round to a
// RoundCard to display. `players` is the list of the game's players so the
// dropdowns can show real names; `open`/`onClose` control the shared Modal.

// Different non-hosts can each report a (possibly different) missing round;
// the backend appends their comments together separated by "\n---\n" instead
// of overwriting (see reportMissingRound). Split them back apart so each one
// shows as its own line instead of one run-together paragraph.
function splitMissingRoundComments(comment) {
  return comment.split("\n---\n");
}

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

// A brand-new round (added via "+ Add round") has no roundNumber yet. Number
// it starting one past the highest number already in use — NOT by its
// position in the array, which shifts as soon as an earlier round is
// removed and would risk landing on a number an existing round already has.
// Called once per render; the render loop and saveToBackend both use its
// result, so the number shown on a card always matches what gets submitted.
function resolveRoundNumbers(list) {
  const existingNumbers = list.map((r) => r.roundNumber).filter(Boolean);
  let nextNumber =
    existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 1;
  return list.map((round) => round.roundNumber ?? nextNumber++);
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
    wasCorrected: r.wasCorrected,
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
  missingRoundReported = false,
  missingRoundComment = "",
}) {
  const showToast = useToast();
  const user = useUser();
  const refreshUser = useRefreshUser();
  // The list of rounds. We start with a single empty round.
  const [rounds, setRounds] = useState([emptyRound()]);
  // Whether the "Report a player" popup is open.
  const [showReportPlayer, setShowReportPlayer] = useState(false);
  // True while the initial fetch is in flight. Prevents banners from flashing
  // the wrong state before the real rounds arrive from the API.
  const [loadingRounds, setLoadingRounds] = useState(true);
  // Whether this user already reported a missing round (hides the button).
  const [reported, setReported] = useState(missingRoundReported);
  // Report-form state: whether it is open and the comment text.
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportComment, setReportComment] = useState("");
  // Host: whether the "Are you sure?" popup is open before a final submit.
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  // Host: which save request (if any) is in flight — 'draft', 'submit', or null.
  // Drives the spinner + disables both buttons so a double-click can't fire twice.
  const [saving, setSaving] = useState(null);
  // Frozen at load time: was there a disputed round when the modal opened?
  // Used for hostCorrecting instead of a live check on `rounds`, so removing
  // the only disputed round (via the trash icon) doesn't hide the re-submit
  // button before the host can actually submit that removal.
  const [hadDisputedRound, setHadDisputedRound] = useState(false);

  // When the modal opens, load any rounds the host already saved.
  // Reset to the default empty round first — otherwise, if this component
  // instance is reused for a different game (e.g. no unmount in between),
  // the previous game's rounds would still be showing while this one loads.
  useEffect(() => {
    setRounds([emptyRound()]);
    setHadDisputedRound(false);
    setLoadingRounds(true);
    async function loadRounds() {
      setLoadingRounds(true);
      try {
        const res = await fetch(`${BACKEND_URL}/games/${gameId}/rounds`, {
          credentials: "include",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.length > 0) {
          setRounds(data.map(mapApiRound));
          setHadDisputedRound(data.some((r) => r.phase === "Disputed"));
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
      const res = await fetch(`${BACKEND_URL}/rounds/${roundId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isConfirmed, ...proposal }),
      });
      if (!res.ok) throw new Error("Failed");
      const updated = await fetch(`${BACKEND_URL}/games/${gameId}/rounds`, {
        credentials: "include",
      });
      if (updated.ok) {
        const data = await updated.json();
        if (data.length > 0) {
          setRounds(data.map(mapApiRound));
        }
      }
      refreshUser();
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
    const roundNumbers = resolveRoundNumbers(rounds);
    const body = {
      isDraft,
      rounds: rounds.map((round, index) => ({
        roundNumber: roundNumbers[index],
        teamA: [round.aPlayer1, round.aPlayer2],
        teamB: [round.bPlayer1, round.bPlayer2],
        scoreTeamA: Number(round.scoreA),
        scoreTeamB: Number(round.scoreB),
      })),
    };
    setSaving(isDraft ? "draft" : "submit");
    try {
      const res = await fetch(`${BACKEND_URL}/games/${gameId}/rounds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed");
      if (!isDraft) showToast("Results submitted", true);
      onClose();
    } catch {
      alert("Could not save rounds. Please try again.");
    } finally {
      // Reset on both success and failure — otherwise, if this component
      // instance is reused for another game, its buttons would stay stuck
      // on "Saving…" forever after a successful save.
      setSaving(null);
    }
  }

  // Host has submitted once any round has left the Draft phase. A round the host
  // may still edit is a Draft, a Disputed round (being corrected), or a brand-new
  // unsaved round.
  const hostSubmitted =
    isHost && rounds.some((r) => r.phase && r.phase !== "Draft");
  function hostCanEditRound(round) {
    return !round.id || round.phase === "Draft" || round.phase === "Disputed";
  }

  // Spikeball score validation: checks if a single round's scores are valid.
  function isRoundValid(round) {
    return validateSpikeballScore(round.scoreA, round.scoreB) === null;
  }

  // All players must be selected and all scores must follow Spikeball rules.
  const allRoundsValid = rounds.every((round) => {
    const playersChosen =
      round.aPlayer1 && round.aPlayer2 && round.bPlayer1 && round.bPlayer2;
    return playersChosen && isRoundValid(round);
  });

  // Returns an error string for a single round, or null if valid. Stays quiet
  // while the fields are still empty or at the "0 - 0" placeholder, so the
  // error doesn't flash before the host has actually typed a score.
  function getRoundError(round) {
    if (round.scoreA === "" || round.scoreB === "") return null;
    if (Number(round.scoreA) === 0 && Number(round.scoreB) === 0) return null;
    return validateSpikeballScore(round.scoreA, round.scoreB);
  }

  // Waiting: a review window (first or second) is open, so the host can't edit.
  const hostIsWaiting =
    isHost && rounds.some((r) => r.phase === "Review" || r.phase === "Recheck");

  // Correcting: the window has closed and there is something to fix (disputed
  // rounds or a reported missing round). Only shown AFTER the window closes.
  // !loadingRounds guards against the flash: missingRoundReported arrives as a
  // prop before the round data (with its phases) has finished loading.
  // Uses hadDisputedRound (frozen at load) instead of a live check on `rounds`
  // — otherwise removing the only disputed round via the trash icon hides
  // this (and the re-submit button with it) before the host can submit.
  const hostCorrecting =
    isHost && !loadingRounds && !hostIsWaiting && (hadDisputedRound || missingRoundReported);

  // Non-host sees this banner while the host is still drafting: either no rounds
  // exist yet (!r.id = default empty round) or every round is still a Draft.
  // loadingRounds guards against the flash: don't show it while fetching.
  const hostIsEditing =
    !isHost &&
    !loadingRounds &&
    rounds.every((r) => !r.id || r.phase === "Draft");

  // Non-host, second (final) review window: a round in 'Recheck' has already
  // been corrected once. Disputing it again skips a second correction — it
  // just goes straight to 'Unresolved' (see autoConfirmExpiredRounds in the
  // backend), so we warn them before they click Dispute.
  const inFinalReview = !isHost && rounds.some((r) => r.phase === "Recheck");

  // Everyone in this game except the logged-in user — who "Report a player"
  // lets you pick from.
  const reportablePlayers = players
    .filter((p) => p.id !== user?.id)
    .map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}` }));

  // Host footer: while drafting, Save draft / Enter results. While correcting a
  // disputed round, a single Re-submit button. Otherwise (waiting/done) nothing.
  const footer = (
    <div className="flex flex-col gap-2 sm:flex-row sm:justify-end sm:gap-3">
      {isHost && !loadingRounds && !hostSubmitted && !hostCorrecting && (
        <>
          <button
            onClick={onClose}
            disabled={!!saving}
            className="text-xs font-semibold py-2 px-4 rounded-full text-ink hover:bg-green-soft cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed sm:text-sm sm:py-2 sm:px-5"
          >
            Cancel
          </button>
          <button
            onClick={() => saveToBackend(true)}
            disabled={!!saving}
            className="text-xs font-semibold py-2 px-4 rounded-full bg-white border border-border text-ink hover:bg-green-soft cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 sm:text-sm sm:py-2 sm:px-5"
          >
            {saving === "draft" && (
              <Loader2 size={14} className="animate-spin" />
            )}
            {saving === "draft" ? "Saving…" : "Save draft"}
          </button>
          <button
            onClick={() => setShowConfirmSubmit(true)}
            disabled={!allRoundsValid || !!saving}
            className={`text-xs font-semibold py-2 px-4 rounded-full text-white flex items-center justify-center gap-2 sm:text-sm sm:py-2 sm:px-5 ${
              allRoundsValid && !saving
                ? "bg-green-dark hover:opacity-90 cursor-pointer"
                : "bg-green-dark/40 cursor-not-allowed"
            }`}
          >
            {saving === "submit" && (
              <Loader2 size={14} className="animate-spin" />
            )}
            {saving === "submit" ? "Submitting…" : "Enter results →"}
          </button>
        </>
      )}
      {isHost && hostCorrecting && (
        <>
          <button
            onClick={onClose}
            disabled={!!saving}
            className="text-xs font-semibold py-2 px-4 rounded-full text-ink hover:bg-green-soft cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed sm:text-sm sm:py-2 sm:px-5"
          >
            Cancel
          </button>
          <button
            onClick={() => setShowConfirmSubmit(true)}
            disabled={!allRoundsValid || !!saving}
            className={`text-xs font-semibold py-2 px-4 rounded-full text-white flex items-center justify-center gap-2 sm:text-sm sm:py-2 sm:px-5 ${
              allRoundsValid && !saving
                ? "bg-green-dark hover:opacity-90 cursor-pointer"
                : "bg-green-dark/40 cursor-not-allowed"
            }`}
          >
            {saving === "submit" && (
              <Loader2 size={14} className="animate-spin" />
            )}
            {saving === "submit" ? "Submitting…" : "Re-submit results →"}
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
            Your results have been submitted. Players now have 24 hours to
            review and dispute any rounds. Anything not disputed will be
            confirmed automatically.
            <br />
            Once the review window closes, you'll be able to make corrections or
            add any missing rounds if needed.
          </div>
        )}
        {/* Host: some rounds were disputed. Correct them, or add a round a player
            said was missing (they can note that in their dispute comment). */}
        {hostCorrecting && (
          <>
            {rounds.some((r) => r.phase === "Disputed") && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2 text-sm text-red-700">
                Some rounds were disputed. See each player's proposed score
                below and correct them.
              </div>
            )}
            {missingRoundReported && (
              <div className="bg-amber-50 border-2 border-amber-400 rounded-lg px-4 py-3 text-sm">
                <p className="font-bold text-amber-800">⚠ A round is missing</p>
                {missingRoundComment && (
                  <div className="mt-1 flex flex-col gap-1">
                    {splitMissingRoundComments(missingRoundComment).map(
                      (c, i) => (
                        <p key={i} className="text-amber-900 italic">
                          {c}
                        </p>
                      ),
                    )}
                  </div>
                )}
                <p className="mt-1 text-amber-700">
                  Add the missing round below and re-submit.
                </p>
              </div>
            )}
          </>
        )}
        {/* Non-host: the host is still entering the results. */}
        {hostIsEditing && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 text-sm text-blue-700">
            The host is entering the results.
          </div>
        )}
        {/* Non-host: this is the final review window — the host won't get
            another chance to correct it. A single dispute here isn't enough
            on its own; it takes at least 2 players disputing the same round. */}
        {inFinalReview && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2 text-sm text-red-700">
            ⚠ This is the final review round. If at least 2 players dispute a
            round, it goes straight to <strong>unresolved</strong> and won't
            count. The host won't get another chance to fix it.
          </div>
        )}

        {/* While the real rounds are still loading, show a spinner instead of
            the default empty round — otherwise the host could start typing
            into a round that's about to be replaced by the fetched data. */}
        {loadingRounds ? (
          <div className="flex justify-center py-6">
            <Loader2 size={20} className="animate-spin text-ink-muted" />
          </div>
        ) : (
          resolveRoundNumbers(rounds).map((roundNumber, index) => {
            const round = rounds[index];
            const error = isHost ? getRoundError(round) : null;
            // Host can only edit drafts and disputed rounds; everything else is
            // locked. Non-host inputs are always read-only.
            const roundDisabled = isHost ? !hostCanEditRound(round) : true;
            return (
              <div key={index}>
                <RoundCard
                  round={round}
                  roundNumber={roundNumber}
                  players={players}
                  onChange={(field, value) => updateRound(index, field, value)}
                  onRemove={() => removeRound(index)}
                  readOnly={!isHost}
                  disabled={roundDisabled}
                  phase={round.phase}
                  myResponse={round.myResponse}
                  disputes={round.disputes}
                  wasCorrected={round.wasCorrected}
                  onRespond={(isConfirmed, proposal) =>
                    respondToRound(round.id, isConfirmed, proposal)
                  }
                />
                {error && (
                  <p className="text-xs text-red-600 mt-1 ml-1">{error}</p>
                )}
              </div>
            );
          })
        )}

        {/* Host only: "Add round" while drafting, and again while correcting a
            dispute so the host can add a round a player said was missing. */}
        {isHost && !loadingRounds && (!hostSubmitted || hostCorrecting) && (
          <button
            onClick={addRound}
            className="h-10 rounded-lg border-2 border-dashed border-green/40 text-[13px] font-semibold text-green-dark hover:bg-green-soft cursor-pointer"
          >
            + Add round
          </button>
        )}

        {/* Non-host: report a missing round while the review window is open. */}
        {!isHost &&
          !reported &&
          rounds.some((r) => r.phase === "Review") &&
          (showReportForm ? (
            <div className="border border-amber-200 rounded-xl p-3 flex flex-col gap-2">
              <p className="text-[13px] font-semibold text-amber-800">
                Describe the missing round
              </p>
              <textarea
                value={reportComment}
                onChange={(e) => setReportComment(e.target.value)}
                placeholder="e.g. Round 3: Jonas & Tim vs Helen & Laura, 21–15"
                rows={2}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowReportForm(false)}
                  className="text-xs font-semibold py-1.5 px-4 rounded-full text-ink hover:bg-green-soft cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    try {
                      const res = await fetch(
                        `${BACKEND_URL}/games/${gameId}/report-missing-round`,
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          credentials: "include",
                          body: JSON.stringify({
                            comment: reportComment.trim(),
                          }),
                        },
                      );
                      if (!res.ok) throw new Error();
                      setReported(true);
                      setShowReportForm(false);
                    } catch {
                      alert("Could not report. Please try again.");
                    }
                  }}
                  className="text-xs font-semibold py-1.5 px-4 rounded-full text-white bg-amber-600 hover:opacity-90 cursor-pointer"
                >
                  Report
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowReportForm(true)}
              className="h-10 rounded-lg border-2 border-dashed border-amber-300 text-[13px] font-semibold text-amber-700 hover:bg-amber-50 cursor-pointer"
            >
              Report missing round
            </button>
          ))}
        {!isHost && reported && (
          <div className="bg-amber-50 border-2 border-amber-400 rounded-lg px-4 py-3 text-sm">
            <p className="font-bold text-amber-800">
              Missing round reported. The host will be notified.
            </p>
            {/* reportComment is what was just typed this session; missingRoundComment
                is the persisted value from the backend (used after reopening the modal),
                and may combine more than one player's report. */}
            {(reportComment || missingRoundComment) && (
              <div className="mt-1 flex flex-col gap-1">
                {splitMissingRoundComments(
                  reportComment || missingRoundComment,
                ).map((c, i) => (
                  <p key={i} className="text-amber-900 italic">
                    {c}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        <p className="text-xs text-ink-muted">
          {isHost
            ? "Any dispute lets you correct the round once. It only stops counting if 2+ dispute again after that."
            : "Anything you don't dispute is auto-confirmed after 24 h. To dispute, propose the correct score."}
        </p>

        {/* Reporting behavior (e.g. cheating) is separate from disputing a
            score, so it's available to host and non-host alike, at any point. */}
        <button
          onClick={() => setShowReportPlayer(true)}
          className="self-start text-xs font-semibold text-ink-muted underline hover:text-loss cursor-pointer"
        >
          Report a player
        </button>
      </div>

      <ReportPlayerModal
        open={showReportPlayer}
        onClose={() => setShowReportPlayer(false)}
        gameId={gameId}
        players={reportablePlayers}
      />

      <ConfirmSubmitModal
        open={showConfirmSubmit}
        onClose={() => setShowConfirmSubmit(false)}
        onConfirm={() => {
          setShowConfirmSubmit(false);
          saveToBackend(false);
        }}
        isCorrection={hostCorrecting}
      />
    </Modal>
  );
}
