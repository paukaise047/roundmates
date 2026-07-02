import {
  useSubscription,
  useUpdateSubscription,
  useUser,
  useUserLoading,
} from "../hooks/userHooks";
import { useState, useEffect } from "react";
import { Edit, Trash } from "lucide-react";
import { BACKEND_URL } from "../config";
import Button from "../components/ui/Button";
import { useNavigate, useOutletContext } from "react-router-dom";
import EditProfileModal from "../components/settingsComponents/EditProfileModal";
import CancelSubscriptionModal from "../components/settingsComponents/CancelSubscriptionModal";
import DeleteAccountModal from "../components/settingsComponents/DeleteAccountModal";
import EditProfilePictureModal from "../components/settingsComponents/EditProfilePictureModal";
import Avatar from "../components/ui/Avatar";
import { useToast } from "../hooks/useToast";
const premiumPlanNames = {
  monthly: "Premium Monthly Plan",
  yearly: "Premium Yearly Plan",
};

export default function SettingsPage() {
  const user = useUser();
  const subscription = useSubscription();
  const updateSubscription = useUpdateSubscription();
  const loadingUser = useUserLoading();

  const premium = subscription?.tier === "Premium";
  const subscriptionCancelled = subscription?.cancelAtPeriodEnd;

  const navigate = useNavigate();
  const showToast = useToast();

  const [plans, setPlans] = useState(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [subscriptionModalOpen, setSubscriptionModalOpen] = useState(false);
  const [deleteAccountModalOpen, setDeleteAccountModalOpen] = useState(false);
  const [pictureModalOpen, setPictureModalOpen] = useState(false);

  // Shared cache-busting counter from MainLayout. pictureVersion goes into the
  // avatar's ?t= URL; bumpPicture() changes it after an upload so both this
  // avatar and the navbar reload the new picture.
  const { pictureVersion, bumpPicture } = useOutletContext();

  const handleUpgrade = () => {
    navigate("/choose-subscription");
  };

  const handleResume = () => {
    // Remember the current subscription so we can undo if the server says no.
    const previous = subscription;

    // Optimistic update: flip the button to "active" right away so the UI
    // feels instant. The spread (...) copies the old subscription and only
    // overwrites cancelAtPeriodEnd, which is what drives the two views.
    updateSubscription({ ...subscription, cancelAtPeriodEnd: false });

    const resumeSub = async () => {
      const res = await fetch(
        `${BACKEND_URL}/subscriptions/resumeSubscription`,
        {
          method: "POST",
          credentials: "include",
        },
      );

      if (!res.ok) {
        console.log(res.status);
        updateSubscription(previous); // roll back to the cancelled state
        showToast("Could not resume subscription. Please try again.", false);
      }
    };

    resumeSub();
  };

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const [monthlyRes, yearlyRes] = await Promise.all([
          fetch(
            `${BACKEND_URL}/plans/getPlanByName?name=${encodeURIComponent(premiumPlanNames.monthly)}`,
            { credentials: "include" },
          ),
          fetch(
            `${BACKEND_URL}/plans/getPlanByName?name=${encodeURIComponent(premiumPlanNames.yearly)}`,
            { credentials: "include" },
          ),
        ]);

        if (!monthlyRes.ok)
          throw new Error(`Server returned ${monthlyRes.status}`);
        if (!yearlyRes.ok)
          throw new Error(`Server returned ${yearlyRes.status}`);

        setPlans({
          monthly: await monthlyRes.json(),
          yearly: await yearlyRes.json(),
        });
      } catch (err) {
        console.error("Failed to fetch plans:", err);
      }
    };
    fetchPlans();
  }, []);

  return (
    <div className="flex justify-center">
      <div className="flex flex-col items-start max-w-300">
        <h1 className="text-2xl font-bold mt-8">Account Settings</h1>
        <p className="text-sm text-ink-muted mt-2">
          Manage your personal info and how others see you.
        </p>
        {!loadingUser && (
          <>
            {/* Round profile picture with a link underneath to change it. */}
            <div className="flex flex-col items-center gap-2 mt-8 w-full">
              <Avatar
                initials={
                  user ? `${user.firstName[0]}${user.lastName[0]}` : ""
                }
                src={`${BACKEND_URL}/users/${user?.id}/picture?t=${pictureVersion}`}
                size={96}
              />
              <button
                className="text-sm text-ink-muted underline hover:text-ink cursor-pointer"
                onClick={() => setPictureModalOpen(true)}
              >
                Change profile picture
              </button>
            </div>

            <div className="flex text-sm mt-8 w-full">
              <p className="flex-1 text-ink-muted">First Name</p>
              <p className="flex-[1.5]">{user?.firstName}</p>
            </div>
            <div className="flex text-sm mt-4 w-full">
              <p className="flex-1 text-ink-muted">Last Name</p>
              <p className="flex-[1.5]">{user?.lastName}</p>
            </div>
            <div className="flex text-sm mt-4 w-full">
              <p className="flex-1 text-ink-muted">Email</p>
              <p className="flex-[1.5]">{user?.email}</p>
            </div>
            <div className="flex text-sm mt-4 w-full">
              <p className="flex-1 text-ink-muted">Phone</p>
              <p className="flex-[1.5]">{user?.phoneNr}</p>
            </div>
            <div className="flex mt-8 gap-4 w-full">
              <button
                className="flex items-center text-ink-muted text-sm border-ink-muted border-2 rounded-2xl px-3 py-2 hover:opacity-90 cursor-pointer"
                onClick={() => setEditModalOpen(true)}
              >
                <Edit className="mr-2 w-4 h-4" />
                Edit
              </button>
              <button
                className="flex items-center text-loss text-sm border-loss border-2 rounded-2xl px-3 py-2 hover:opacity-90 cursor-pointer"
                onClick={() => setDeleteAccountModalOpen(true)}
              >
                <Trash className="mr-2 w-4 h-4" />
                Delete Account
              </button>
            </div>

            {!premium && (
              <>
                <h1 className="text-2xl font-bold mt-10">Subscription</h1>
                <p className="text-sm text-ink-muted mt-4">
                  Upgrade anytime: monthly, cancel whenever, no minimum term.
                </p>
                <div className="bg-[#f0f0f0] w-full rounded-2xl flex items-center justify-between px-4 py-2 mt-4">
                  <div className="flex flex-col">
                    <p className="text-ink-muted text-xs">Current Plan</p>
                    <p className="text-ink font-bold">Free</p>
                  </div>
                  <p className="text-ink-muted text-xs">No billing on File</p>
                </div>

                <div className="flex gap-4">
                  <div className="border-2 rounded-xl flex flex-col gap-4 px-4 py-6 mt-4">
                    <div className="flex pt-2 justify-between gap-30 items-center">
                      <h2 className="text-left font-bold text-2xl">Free</h2>
                      <div className="bg-[#f0f0f0] rounded-full px-2 py-1">
                        <p className="text-ink-muted text-xs font-medium">
                          Current
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="font-bold text-lg">
                        0 EUR
                        <span className="text-ink-muted font-medium text-sm">
                          {" / "}forever
                        </span>
                      </p>
                    </div>

                    <ul className="list-disc pl-5 space-y-1 text-ink text-sm">
                      <li>Join unlimited games</li>
                      <li>Use the ranking system</li>
                      <li>Host up to 3 games per month</li>
                    </ul>
                  </div>

                  <div className="border-2 rounded-xl flex flex-col gap-4 px-4 py-6 mt-4">
                    <div className="flex pt-2 justify-between gap-8 items-center">
                      <h2 className="text-left font-bold text-2xl">Premium</h2>
                      <div className="bg-green-dark rounded-full px-2 py-1">
                        <p className="text-white text-xs font-medium">
                          Recommended
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="font-bold text-lg">
                        {plans?.monthly?.price} {plans?.monthly?.currency}
                        <span className="text-ink-muted font-medium text-sm">
                          {" / "}Month
                        </span>
                      </p>
                      <p className="text-ink-muted text font-medium text-sm">
                        or {plans?.yearly?.price} {plans?.yearly?.currency} /
                        Year
                      </p>
                    </div>

                    <ul className="list-disc pl-5 space-y-1 text-ink text-sm">
                      <li>Everything from free</li>
                      <li>Create unlimited games</li>
                      <li>Premium-players-only filter</li>
                      <li>Advanced statistics</li>
                      <li>Priority in player feed</li>
                    </ul>
                    <div className="w-4/5 self-center">
                      <Button size="wide" onClick={handleUpgrade}>
                        Upgrade now
                      </Button>
                    </div>
                  </div>
                </div>
              </>
            )}

            {premium && (
              <>
                {!subscriptionCancelled && (
                  <>
                    <h1 className="text-2xl font-bold mt-10">Subscription</h1>
                    <div className="bg-[#f0f0f0] w-full rounded-2xl flex items-center justify-between px-4 py-2 mt-4">
                      <div className="flex flex-col">
                        <p className="text-ink-muted text-xs">Current Plan</p>
                        <p className="text-ink font-bold">Premium</p>
                      </div>
                      <p className="text-ink-muted text-xs">
                        {subscription.billingCycle} billing
                      </p>
                    </div>
                    <div className="mt-8">
                      <button
                        className="flex items-center text-loss text-sm border-loss border-2 rounded-2xl px-3 py-2 hover:opacity-90 cursor-pointer"
                        onClick={() => setSubscriptionModalOpen(true)}
                      >
                        <Edit className="mr-2 w-4 h-4" />
                        Cancel Subscription
                      </button>
                    </div>
                  </>
                )}
                {subscriptionCancelled && (
                  <>
                    <div className="flex w-full justify-between items-center  mt-10">
                      <h1 className="text-2xl font-bold">Subscription</h1>
                      <button
                        className="rounded-2xl text-sm font-bold text-white bg-green-dark border-2 text px-3 py-2 hover:opacity-90 cursor-pointer"
                        onClick={handleResume}
                      >
                        Resume
                      </button>
                    </div>
                    <div className="bg-[#f0f0f0] w-full rounded-2xl flex items-center justify-between px-4 py-2 mt-4">
                      <div className="flex flex-col">
                        <p className="text-ink-muted text-xs">Current Plan</p>
                        <p className="text-ink font-bold">Premium</p>
                      </div>
                      <p className="text-xs bg-loss text-white font-bold rounded-full px-2 py-1">
                        Cancelled
                      </p>
                    </div>
                    <div className="mt-4 text-sm text-loss font-bold border-loss text px-3 py-2">
                      The current subscription expires on the{" "}
                      {new Date(
                        subscription?.currentPeriodEnd,
                      ).toLocaleDateString("en-Gb")}
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
      <EditProfileModal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        user={user}
      />
      <CancelSubscriptionModal
        open={subscriptionModalOpen}
        onClose={() => setSubscriptionModalOpen(false)}
        subscription={subscription}
      ></CancelSubscriptionModal>
      <DeleteAccountModal
        open={deleteAccountModalOpen}
        onClose={() => setDeleteAccountModalOpen(false)}
      ></DeleteAccountModal>
      <EditProfilePictureModal
        open={pictureModalOpen}
        onClose={() => setPictureModalOpen(false)}
        onUploaded={bumpPicture}
      />
    </div>
  );
}
