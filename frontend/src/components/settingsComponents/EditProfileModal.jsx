import { useState, useRef, useEffect } from "react";
import { Edit, Check, X } from "lucide-react";
import Modal from "../ui/Modal";
import { BACKEND_URL } from "../../config";
import { useRefreshUser } from "../../hooks/userHooks";
import { useToast } from "../../hooks/useToast";

// Callback ref: when the input becomes the one being edited, React attaches the
// node here and we focus it.
function focusOnEdit(node) {
  if (node) node.focus();
}

function EditableRow({
  label,
  placeholder,
  value,
  onChange,
  isEditing,
  onStart,
  onSave,
  onCancel,
}) {
  return (
    <div className="flex items-center gap-4 justify-between">
      <input
        className="h-11 flex-1 rounded-xl border border-border px-4 text-base placeholder:text-ink-muted focus:border-green-dark focus:outline-none"
        disabled={!isEditing}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        ref={isEditing ? focusOnEdit : null}
      ></input>

      {!isEditing && (
        <button
          className="flex items-center justify-start pl-4 w-56 h-11 text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
          onClick={onStart}
        >
          <Edit className="mr-2 w-4 h-4" />
          Change {label}
        </button>
      )}

      {isEditing && (
        <div className="flex gap-x-2 w-56">
          <button
            className="flex flex-1 items-center justify-start pl-4 h-11 text-green-dark text-sm border-green-dark border-2 rounded-2xl hover:opacity-90 cursor-pointer"
            onClick={onSave}
          >
            <Check className="mr-2 w-4 h-4" />
            Save
          </button>
          <button
            className="flex flex-1 items-center justify-start pl-4 h-11 text-loss text-sm border-loss border-2 rounded-2xl hover:opacity-90 cursor-pointer"
            onClick={onCancel}
          >
            <X className="mr-2 w-4 h-4" />
            Abort
          </button>
        </div>
      )}
    </div>
  );
}

// The "Edit Profile" popup used on the Settings page.
// Props:
//   open    — whether the modal is shown (owned by the parent page)
//   onClose — called when the modal should close
//   user    — the current user, used to pre-fill the inputs

export default function EditProfileModal({ open, onClose, user }) {
  const refreshUser = useRefreshUser();
  const showToast = useToast();
  const [edit, setEdit] = useState("");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNr, setPhoneNr] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const currentPasswordRef = useRef(null);
  useEffect(() => {
    if (edit === "password") currentPasswordRef.current?.focus();
  }, [edit]);

  // One entry per editable field. Each row reads/writes its own piece of state
  const rows = [
    {
      field: "firstName",
      label: "First Name",
      placeholder: user?.firstName,
      value: firstName,
      setValue: setFirstName,
    },
    {
      field: "lastName",
      label: "Last Name",
      placeholder: user?.lastName,
      value: lastName,
      setValue: setLastName,
    },
    {
      field: "email",
      label: "Email",
      placeholder: user?.email,
      value: email,
      setValue: setEmail,
    },
    {
      field: "phoneNr",
      label: "Phone Number",
      placeholder: user?.phoneNr,
      value: phoneNr,
      setValue: setPhoneNr,
    },
  ];

  const values = { firstName, lastName, email, phoneNr };
  const endpoints = {
    firstName: "/settings/update-first-name",
    lastName: "/settings/update-last-name",
    email: "/settings/update-email",
    phoneNr: "/settings/update-phone-number",
  };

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

  async function savePassword() {
    // 1. All three fields must be filled in.
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please fill in all fields.");
      return;
    }

    // 2. The two "new" fields must match.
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
        {rows.map((row) => (
          <EditableRow
            key={row.field}
            label={row.label}
            placeholder={row.placeholder}
            value={row.value}
            onChange={row.setValue}
            isEditing={edit === row.field}
            onStart={() => changeEdit(row.field)}
            onSave={saveSetting}
            onCancel={() => changeEdit("")}
          />
        ))}

        {/* Password section. */}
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
