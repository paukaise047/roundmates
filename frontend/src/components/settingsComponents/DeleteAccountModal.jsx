import { AlertTriangle } from "lucide-react";
import Modal from "../ui/Modal";
import { BACKEND_URL } from "../../config";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../hooks/useToast";
import { useRefreshUser } from "../../hooks/userHooks";

// The "Delete Account" confirmation popup used on the Settings page.
// Props:
//   open         — whether the modal is shown (owned by the parent page)
//   onClose      — called when the modal should close

export default function DeleteAccountModal({ open, onClose }) {
  const refreshUser = useRefreshUser();
  const navigate = useNavigate();
  const showToast = useToast();
  async function confirmDelete() {
    try {
      const res = await fetch(`${BACKEND_URL}/users/me`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error(res.status);
      }
      refreshUser();
      navigate("/");
    } catch (error) {
      console.log(error.message);
      showToast("Could not delete account. Please try again.", false);
    }
  }
  const footer = (
    <div className="flex justify-end gap-3">
      <button
        className="text-sm text-ink-muted border-ink-muted border-2 rounded-2xl px-4 py-2 hover:opacity-90 cursor-pointer"
        onClick={onClose}
      >
        Keep Account
      </button>
      <button
        className="text-sm text-white bg-loss font-bold rounded-2xl px-4 py-2 hover:opacity-90 cursor-pointer"
        onClick={confirmDelete}
      >
        Delete Account
      </button>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      category="Account"
      title="Delete Account"
      footer={footer}
    >
      <div className="flex items-start gap-3 rounded-xl bg-loss-soft border border-loss/30 px-4 py-4">
        <AlertTriangle className="w-5 h-5 text-loss shrink-0 mt-0.5" />
        <div className="text-sm text-ink">
          <p className="font-bold">Are you sure you want to leave us?</p>
          <p className="mt-1 text-ink-muted">
            All your personal progress, statistics and friends will be lost and
            can never be recovered.
          </p>
        </div>
      </div>
    </Modal>
  );
}
