import { useUser, useUserLoading } from "../hooks/userHooks";
import { useState } from "react";
import { Edit, Trash } from "lucide-react";
import { BACKEND_URL } from "../config";
import Button from "../components/ui/Button";
import { useNavigate, useOutletContext } from "react-router-dom";
import EditProfileModal from "../components/settingsComponents/EditProfileModal";
import DeleteAccountModal from "../components/settingsComponents/DeleteAccountModal";
import EditProfilePictureModal from "../components/settingsComponents/EditProfilePictureModal";
import Avatar from "../components/ui/Avatar";
import { useToast } from "../hooks/useToast";

export default function SettingsPage() {
  const user = useUser();
  const loadingUser = useUserLoading();

  const premium = user?.isPremium;
  const subscriptionCancelled = user?.cancelAtPeriodEnd;

  const navigate = useNavigate();
  const showToast = useToast();

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteAccountModalOpen, setDeleteAccountModalOpen] = useState(false);
  const [pictureModalOpen, setPictureModalOpen] = useState(false);

  // Shared cache-busting counter from MainLayout. pictureVersion goes into the
  // avatar's ?t= URL; bumpPicture() changes it after an upload so both this
  // avatar and the navbar reload the new picture.
  const { pictureVersion, bumpPicture } = useOutletContext();

  const handleUpgrade = () => {
    navigate("/choose-subscription");
  };

  // Send the user to Stripe's own billing portal, where they can change,
  // cancel or resume their plan and update payment details. The backend
  // creates the session and returns the URL we redirect the browser to.
  const handleManageSubscription = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/payments/create-portal-session`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const { url } = await res.json();
      window.location.href = url;
    } catch (error) {
      console.error(error);
      showToast(
        "Could not open the subscription portal. Please try again.",
        false,
      );
    }
  };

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
                initials={user ? `${user.firstName[0]}${user.lastName[0]}` : ""}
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
                        2,99 €
                        <span className="text-ink-muted font-medium text-sm">
                          {" / "}Month
                        </span>
                      </p>
                      <p className="text-ink-muted text font-medium text-sm">
                        or 24,99 € / Year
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
                <div className="flex w-full justify-between items-center mt-10">
                  <h1 className="text-2xl font-bold">Subscription</h1>
                  <button
                    className="rounded-2xl text-sm font-bold text-white bg-green-dark border-2 px-3 py-2 hover:opacity-90 cursor-pointer"
                    onClick={handleManageSubscription}
                  >
                    Manage Subscription
                  </button>
                </div>
                <div className="bg-[#f0f0f0] w-full rounded-2xl flex items-center justify-between px-4 py-2 mt-4">
                  <div className="flex flex-col">
                    <p className="text-ink-muted text-xs">Current Plan</p>
                    <p className="text-ink font-bold">Premium</p>
                  </div>
                  {subscriptionCancelled ? (
                    <p className="text-xs bg-loss text-white font-bold rounded-full px-2 py-1">
                      Cancelled
                    </p>
                  ) : (
                    <p className="text-ink-muted text-xs">Active</p>
                  )}
                </div>
                {subscriptionCancelled && (
                  <div className="mt-4 text-sm text-loss font-bold px-3 py-2">
                    The current subscription expires on the{" "}
                    {new Date(user?.currentPeriodEnd).toLocaleDateString(
                      "en-Gb",
                    )}
                  </div>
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
