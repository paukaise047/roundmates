import { AlertTriangle } from "lucide-react";
import Modal from "../ui/Modal";
import { BACKEND_URL } from "../../config";
import { useUpdateSubscription } from "../../hooks/userHooks";
import { useToast } from "../../hooks/useToast";

// The "Cancel Subscription" confirmation popup used on the Settings page.
// Props:
//   open         — whether the modal is shown (owned by the parent page)
//   onClose      — called when the modal should close
//   subscription — the active subscription, used to show when it still runs until
export default function CancelSubscriptionModal({
  open,
  onClose,
  subscription,
}) {
  const updateSubscription = useUpdateSubscription();
  const showToast = useToast();

  // Format the end date the same way the Settings page does.
  // Optional chaining (?.) guards against subscription being null on an odd
  // render; if it is, we simply show nothing instead of crashing.
  const endDate = subscription?.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd).toLocaleDateString("en-Gb")
    : "";

  function confirmCancel() {
    // Remember the current subscription so we can undo if the server says no.
    const previous = subscription;

    // Optimistic update: flip to the "Cancelled" view and close the modal
    // right away so it feels instant. The spread (...) copies the old
    // subscription and only overwrites cancelAtPeriodEnd.
    updateSubscription({ ...subscription, cancelAtPeriodEnd: true });
    onClose();

    const run = async () => {
      const res = await fetch(
        `${BACKEND_URL}/subscriptions/cancelSubscription`,
        {
          method: "POST",
          credentials: "include",
        },
      );

      if (!res.ok) {
        console.log(res.status);
        updateSubscription(previous); // roll back to the active state
        showToast("Could not cancel subscription. Please try again.", false);
      }
    };

    run();
  }

  const footer = (
    <div className="flex justify-end gap-3">
      <button
        className="text-sm text-ink-muted border-ink-muted border-2 rounded-2xl px-4 py-2 hover:opacity-90 cursor-pointer"
        onClick={onClose}
      >
        Keep subscription
      </button>
      <button
        className="text-sm text-white bg-loss font-bold rounded-2xl px-4 py-2 hover:opacity-90 cursor-pointer"
        onClick={confirmCancel}
      >
        Cancel subscription
      </button>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      category="Subscription"
      title="Cancel Subscription"
      footer={footer}
    >
      <div className="flex items-start gap-3 rounded-xl bg-[#fdf3f3] border border-loss/30 px-4 py-4">
        <AlertTriangle className="w-5 h-5 text-loss shrink-0 mt-0.5" />
        <div className="text-sm text-ink">
          <p className="font-bold">Are you sure you want to leave us?</p>
          <p className="mt-1 text-ink-muted">
            Your Premium subscription stays active until{" "}
            <span className="font-bold text-ink">{endDate}</span>. After that
            your account returns to the Free plan.
          </p>
        </div>
      </div>
    </Modal>
  );
}
