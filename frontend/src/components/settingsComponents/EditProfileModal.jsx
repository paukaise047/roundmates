import { useState, useRef, useEffect } from "react";
import { Edit, Check, X } from "lucide-react";
import Modal from "../ui/Modal";
import { BACKEND_URL } from "../../config";
import { useRefreshUser } from "../../hooks/userHooks";
import { useToast } from "../../hooks/useToast";

// The "Edit Profile" popup used on the Settings page.
// Props:
//   open    — whether the modal is shown (owned by the parent page)
//   onClose — called when the modal should close
//   user    — the current user, used to pre-fill the inputs
// The four "editX" booleans are local because they only control which row is
// currently being edited inside this modal — the parent does not need them.
export default function EditProfileModal({ open, onClose, user }) {
  const refreshUser = useRefreshUser();
  const showToast = useToast();
  const [edit, setEdit] = useState("");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNr, setPhoneNr] = useState("");

  // The password row needs three inputs (current, new, confirm) instead of the
  // single input the other rows use, so it gets its own state and save handler.
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // The password inputs are always on screen now, so autoFocus (which only
  // fires on mount) won't help. We keep a ref to the first input and focus it
  // whenever the password row switches into edit mode.
  const currentPasswordRef = useRef(null);
  useEffect(() => {
    if (edit === "password") currentPasswordRef.current?.focus();
  }, [edit]);

  const values = { firstName, lastName, email, phoneNr };
  const endpoints = {
    firstName: "/settings/update-first-name",
    lastName: "/settings/update-last-name",
    email: "/settings/update-email",
    phoneNr: "/settings/update-phone-number",
  };

  function focusOnEdit(node) {
    if (node) node.focus();
  }

  // Switch which row is being edited. Resetting the inputs first means any
  // text typed in the previous row is discarded when we move to another one.
  function changeEdit(field) {
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhoneNr("");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError("");
    setEdit(field);
  }

  async function saveSetting() {
    const url = BACKEND_URL + endpoints[edit];

    const res = await fetch(url, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [edit]: values[edit] }),
    });

    if (!res.ok) {
      const data = await res.json();
      showToast(data.message || "Could not save changes.", false);
      return;
    }
    refreshUser();
    changeEdit("");
  }

  // Password has its own handler because the body shape and the checks differ
  // from the simple one-field rows above.
  async function savePassword() {
    // 1. All three fields must be filled in.
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please fill in all fields.");
      return;
    }

    // 2. The two "new" fields must match. This is only a client-side typo
    //    check, so we never send confirmPassword to the server.
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords don't match.");
      return;
    }

    const res = await fetch(BACKEND_URL + "/settings/update-password", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    if (!res.ok) {
      // 3. The server rejected it — most likely the current password was wrong.
      const data = await res.json();
      setPasswordError(data.message || "Could not change password.");
      return;
    }

    changeEdit("");
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        (setEdit(""), onClose());
      }}
      title={"Edit Profile"}
    >
      <div className="flex flex-col w-full gap-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-green">
          Personal Information
        </p>
        <div className="flex items-center gap-4 justify-between">
          <input
            className="h-11 flex-1 rounded-xl border border-border px-4 text-base placeholder:text-ink-muted focus:border-green-dark focus:outline-none"
            disabled={edit !== "firstName"}
            placeholder={user?.firstName}
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            ref={edit === "firstName" ? focusOnEdit : null}
          ></input>

          {edit !== "firstName" && (
            <button
              className="flex items-center justify-start pl-4 w-56 h-11 text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
              onClick={() => changeEdit("firstName")}
            >
              <Edit className="mr-2 w-4 h-4" />
              Change First Name
            </button>
          )}

          {edit === "firstName" && (
            <div className="flex gap-x-2 w-56">
              <button
                className="flex flex-1 items-center justify-start pl-4 h-11 text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
                onClick={saveSetting}
              >
                <Check className="mr-2 w-4 h-4" />
                Save
              </button>
              <button
                className="flex flex-1 items-center justify-start pl-4 h-11 text-loss text-sm border-loss border-2 rounded-2xl hover:opacity-90 cursor-pointer"
                onClick={() => changeEdit("")}
              >
                <X className="mr-2 w-4 h-4" />
                Abort
              </button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-4 justify-between">
          <input
            className="h-11 flex-1 rounded-xl border border-border px-4 text-base placeholder:text-ink-muted focus:border-green-dark focus:outline-none"
            disabled={edit !== "lastName"}
            placeholder={user?.lastName}
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            ref={edit === "lastName" ? focusOnEdit : null}
          ></input>

          {edit !== "lastName" && (
            <button
              className="flex items-center justify-start pl-4 w-56 h-11 text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
              onClick={() => changeEdit("lastName")}
            >
              <Edit className="mr-2 w-4 h-4" />
              Change Last Name
            </button>
          )}

          {edit === "lastName" && (
            <div className="flex gap-x-2 w-56">
              <button
                className="flex flex-1 items-center justify-start pl-4 h-11 text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
                onClick={saveSetting}
              >
                <Check className="mr-2 w-4 h-4" />
                Save
              </button>
              <button
                className="flex flex-1 items-center justify-start pl-4 h-11 text-loss text-sm border-loss border-2 rounded-2xl hover:opacity-90 cursor-pointer"
                onClick={() => changeEdit("")}
              >
                <X className="mr-2 w-4 h-4" />
                Abort
              </button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-4 justify-between">
          <input
            className="h-11 flex-1 rounded-xl border border-border px-4 text-base placeholder:text-ink-muted focus:border-green-dark focus:outline-none"
            disabled={edit !== "email"}
            placeholder={user?.email}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            ref={edit === "email" ? focusOnEdit : null}
          ></input>

          {edit !== "email" && (
            <button
              className="flex items-center justify-start pl-4 w-56 h-11 text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
              onClick={() => changeEdit("email")}
            >
              <Edit className="mr-2 w-4 h-4" />
              Change Email
            </button>
          )}

          {edit === "email" && (
            <div className="flex gap-x-2 w-56">
              <button
                className="flex flex-1 items-center justify-start pl-4 h-11 text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
                onClick={saveSetting}
              >
                <Check className="mr-2 w-4 h-4" />
                Save
              </button>
              <button
                className="flex flex-1 items-center justify-start pl-4 h-11 text-loss text-sm border-loss border-2 rounded-2xl hover:opacity-90 cursor-pointer"
                onClick={() => changeEdit("")}
              >
                <X className="mr-2 w-4 h-4" />
                Abort
              </button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-4 justify-between">
          <input
            className="h-11 flex-1 rounded-xl border border-border px-4 text-base placeholder:text-ink-muted focus:border-green-dark focus:outline-none"
            disabled={edit !== "phoneNr"}
            placeholder={user?.phoneNr}
            value={phoneNr}
            onChange={(event) => setPhoneNr(event.target.value)}
            ref={edit === "phoneNr" ? focusOnEdit : null}
          ></input>

          {edit !== "phoneNr" && (
            <button
              className="flex items-center justify-start pl-4 w-56 h-11 text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
              onClick={() => changeEdit("phoneNr")}
            >
              <Edit className="mr-2 w-4 h-4" />
              Change Phone Number
            </button>
          )}

          {edit === "phoneNr" && (
            <div className="flex gap-x-2 w-56">
              <button
                className="flex flex-1 items-center justify-start pl-4 h-11 text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
                onClick={saveSetting}
              >
                <Check className="mr-2 w-4 h-4" />
                Save
              </button>
              <button
                className="flex flex-1 items-center justify-start pl-4 h-11 text-loss text-sm border-loss border-2 rounded-2xl hover:opacity-90 cursor-pointer"
                onClick={() => changeEdit("")}
              >
                <X className="mr-2 w-4 h-4" />
                Abort
              </button>
            </div>
          )}
        </div>

        {/* Password section. Separated from the fields above by a divider line,
            the same way the modal header is divided from its body. Collapsed it
            is just a button; expanded it shows three stacked password inputs. */}
        <div className="mt-2 pt-5 border-t border-border flex flex-col gap-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-green">
            Password
          </p>

          <input
            type="password"
            name="currentPassword"
            autoComplete="current-password"
            className="h-11 w-full rounded-xl border border-border px-4 text-base placeholder:text-ink-muted focus:border-green-dark focus:outline-none"
            placeholder="Current password"
            disabled={edit !== "password"}
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            ref={currentPasswordRef}
          ></input>
          <input
            type="password"
            name="newPassword"
            autoComplete="new-password"
            className="h-11 w-full rounded-xl border border-border px-4 text-base placeholder:text-ink-muted focus:border-green-dark focus:outline-none"
            placeholder="New password"
            disabled={edit !== "password"}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          ></input>
          <input
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            className="h-11 w-full rounded-xl border border-border px-4 text-base placeholder:text-ink-muted focus:border-green-dark focus:outline-none"
            placeholder="Confirm new password"
            disabled={edit !== "password"}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          ></input>

          {passwordError && (
            <p className="text-sm text-loss self-center">{passwordError}</p>
          )}

          {edit !== "password" && (
            <button
              className="flex items-center justify-start pl-4 w-56 h-11 self-center text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
              onClick={() => changeEdit("password")}
            >
              <Edit className="mr-2 w-4 h-4" />
              Change Password
            </button>
          )}

          {edit === "password" && (
            <div className="flex gap-x-2 w-56 self-center">
              <button
                className="flex flex-1 items-center justify-start pl-4 h-11 text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
                onClick={savePassword}
              >
                <Check className="mr-2 w-4 h-4" />
                Save
              </button>
              <button
                className="flex flex-1 items-center justify-start pl-4 h-11 text-loss text-sm border-loss border-2 rounded-2xl hover:opacity-90 cursor-pointer"
                onClick={() => changeEdit("")}
              >
                <X className="mr-2 w-4 h-4" />
                Abort
              </button>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
