import { AlertTriangle } from "lucide-react";
import Modal from "../../ui/Modal";

// "Are you sure?" popup shown before the host's results become final and
// notify the other players. Same pattern as DeleteAccountModal: a Modal with
// a warning box and a Cancel / Confirm footer.
// Props:
//   open         — whether the modal is shown
//   onClose      — called to cancel (keep editing)
//   onConfirm    — called to go ahead and submit
//   isCorrection — true for "Re-submit" after a dispute, false for the first submit
export default function ConfirmSubmitModal({ open, onClose, onConfirm, isCorrection }) {
  const footer = (
    <div className="flex justify-end gap-3">
      <button
        className="text-sm text-ink-muted border-ink-muted border-2 rounded-2xl px-4 py-2 hover:opacity-90 cursor-pointer"
        onClick={onClose}
      >
        Keep editing
      </button>
      <button
        className="text-sm text-white bg-green-dark font-bold rounded-2xl px-4 py-2 hover:opacity-90 cursor-pointer"
        onClick={onConfirm}
      >
        {isCorrection ? "Re-submit results" : "Enter results"}
      </button>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      category="Match result"
      title={isCorrection ? "Re-submit results?" : "Submit these results?"}
      footer={footer}
    >
      <div className="flex items-start gap-3 rounded-xl bg-amber-50 border border-amber-200 px-4 py-4">
        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-sm text-ink">
          <p className="font-bold">Are you sure the scores are correct?</p>
          <p className="mt-1 text-ink-muted">
            {isCorrection
              ? "Players will get one final 24-hour window to review the correction. If at least 2 of them still dispute a round after that, it won't count."
              : "Players will have 24 hours to review and dispute these scores. You won't be able to edit them until that window closes."}
          </p>
        </div>
      </div>
    </Modal>
  );
}
