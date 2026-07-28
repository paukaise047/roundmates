import { useState } from "react";
import Modal from "../ui/Modal";
import { useToast } from "../../hooks/useToast";
import { BACKEND_URL } from "../../config";

// The categories the reporter can pick from. `value` is what's stored in the
// backend's Report.category enum; `label` is what's shown in the dropdown.
const CATEGORIES = [
  { value: "FalseResult", label: "False result / manipulated round" },
  { value: "UnsportsmanlikeBehavior", label: "Unsportsmanlike behavior" },
  { value: "Harassment", label: "Harassment / inappropriate behavior" },
  { value: "Other", label: "Other" },
];

// Popup for reporting a player about a specific game. There's no automated
// action behind this — it just saves the report so the admin team can look
// into it individually.
// Props:
//   open, onClose — control the shared Modal
//   gameId        — the game this report is about
//   players       — reportable players (the reporter already excluded): [{ id, name }]
export default function ReportPlayerModal({ open, onClose, gameId, players }) {
  const showToast = useToast();
  const [reportedUser, setReportedUser] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = reportedUser && category && description.trim() && !submitting;

  function reset() {
    setReportedUser("");
    setCategory("");
    setDescription("");
  }

  function close() {
    reset();
    onClose();
  }

  async function submit() {
    setSubmitting(true);
    try {
      const res = await fetch(`${BACKEND_URL}/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          reportedUser,
          gameSession: gameId,
          category,
          description: description.trim(),
        }),
      });
      if (!res.ok) throw new Error();
      showToast("Report submitted", true);
      close();
    } catch {
      alert("Could not submit the report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const footer = (
    <div className="flex justify-end gap-3">
      <button
        onClick={close}
        disabled={submitting}
        className="text-sm font-semibold py-2.5 px-4 sm:px-6 rounded-full border border-border text-ink hover:bg-surface cursor-pointer whitespace-nowrap disabled:opacity-40"
      >
        Cancel
      </button>
      <button
        onClick={submit}
        disabled={!canSubmit}
        className={`text-sm text-white font-bold rounded-2xl px-4 py-2 ${
          canSubmit ? "bg-loss hover:opacity-90 cursor-pointer" : "bg-loss/40 cursor-not-allowed"
        }`}
      >
        {submitting ? "Submitting…" : "Submit report"}
      </button>
    </div>
  );

  return (
    <Modal open={open} onClose={close} category="Report" title="Report a player" footer={footer}>
      <div className="flex flex-col gap-3">
        <div>
          <label className="text-[13px] font-semibold text-ink">Player</label>
          <select
            value={reportedUser}
            onChange={(e) => setReportedUser(e.target.value)}
            className="w-full h-10 mt-1 px-3 rounded-lg border border-border text-sm"
          >
            <option value="">Select player...</option>
            {players.map((player) => (
              <option key={player.id} value={player.id}>
                {player.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[13px] font-semibold text-ink">Reason</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full h-10 mt-1 px-3 rounded-lg border border-border text-sm"
          >
            <option value="">Select a reason...</option>
            {CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[13px] font-semibold text-ink">What happened?</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what happened, as specifically as you can."
            rows={4}
            className="w-full mt-1 rounded-lg border border-border px-3 py-2 text-sm outline-none resize-none"
          />
        </div>

        <p className="text-xs text-ink-muted">
          Our team reviews reports individually.
        </p>
      </div>
    </Modal>
  );
}
