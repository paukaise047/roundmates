import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Camera } from "lucide-react";
import Card from "../components/ui/Card";
import TextField from "../components/ui/TextField";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";

import { BACKEND_URL } from "../config";
import { useRefreshUser } from "../hooks/userHooks";
import { useToast } from "../hooks/useToast";
import {
  validateName,
  validateEmail,
  validatePhoneNr,
  validatePassword,
} from "../lib/validators";

export default function CreateAccountPage() {
  const max_file_size = 5 * 1024 * 1024;

  const [isModalOpen, setModalOpen] = useState(false);

  const [firstName, setFirstName] = useState("");

  const [lastName, setLastName] = useState("");

  const [email, setEmail] = useState("");

  const [phoneNr, setPhoneNr] = useState("");

  const [password, setPassword] = useState("");

  const [confirmPassword, setConfirmPassword] = useState("");

  const [file, setFile] = useState(null);

  const [previewUrl, setPreviewUrl] = useState("");

  // One object holding the per-field error message (or null/"" when valid).
  // Filled on blur so the user gets feedback before submitting.
  const [errors, setErrors] = useState({});

  // Separate error for the picture, shown inside the upload modal.
  const [pictureError, setPictureError] = useState("");

  const navigate = useNavigate();

  const refreshUser = useRefreshUser();
  const showToast = useToast();

  async function handleSubmit(event) {
    event.preventDefault();

    // The backend never sees the confirm field, so this match is the one rule
    // we must check ourselves before sending.
    if (password !== confirmPassword) {
      setErrors((prev) => ({
        ...prev,
        confirmPassword: "Passwords do not match",
      }));
      return;
    }

    let data = new FormData();
    data.append("firstName", firstName);
    data.append("lastName", lastName);
    data.append("email", email);
    data.append("phoneNr", phoneNr);
    data.append("password", password);
    if (file) data.append("file", file);

    try {
      const rep = await fetch(`${BACKEND_URL}/auth/register`, {
        method: "POST",
        credentials: "include",
        body: data,
      });

      if (!rep.ok) {
        const body = await rep.json();
        showToast(body.message, false);
        return;
      }

      refreshUser();
      navigate("/choose-subscription", { replace: true });
      return;
    } catch {
      // fetch only throws on a network-level failure (backend down, offline),
      // not on a 4xx/5xx — those are handled by the !rep.ok check above.
      showToast("Could not reach the server. Please try again.", false);
    }
  }

  // Checks the picture matches the endpoint rules. Sets an inline error and
  // returns false when it doesn't; clears the error and returns true when it's
  // fine. Shared by the click-to-browse and drag-and-drop handlers.
  function isValidPicture(selectedFile) {
    if (!selectedFile.type.startsWith("image/")) {
      setPictureError("Profile picture must be an image.");
      return false;
    }
    if (selectedFile.size > max_file_size) {
      setPictureError("Profile picture must be 5 MB or smaller.");
      return false;
    }
    setPictureError("");
    return true;
  }

  function handleFileChange(event) {
    const selectedFile = event.target.files[0];
    if (!selectedFile) return;
    if (!isValidPicture(selectedFile)) return;

    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));
  }

  function handleFileDrop(event) {
    event.preventDefault();
    const selectedFile = event.dataTransfer.files[0];

    if (!selectedFile) return;
    if (!isValidPicture(selectedFile)) return;

    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));
  }

  function handleDelete() {
    setFile(null);
    setPreviewUrl("");
    setPictureError("");
    setModalOpen(false);
  }

  return (
    <div className="flex-1 flex justify-center items-center px-6 py-3">
      <Card className="w-full max-w-md">
        <h1 className="text-3xl font-bold text-center mb-4">Create Account</h1>

        <form onSubmit={handleSubmit} className="flex flex-col">
          {/* Profile photo: a round button that opens the upload popup. */}
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setModalOpen(true);
              }}
              className="w-20 h-20 rounded-full bg-green-soft flex items-center justify-center overflow-hidden cursor-pointer"
            >
              {!file ? (
                <Camera />
              ) : (
                <img
                  src={previewUrl}
                  alt="Profile picture preview"
                  className="w-full h-full object-cover"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setModalOpen(true);
              }}
              className="text-sm text-ink-muted underline cursor-pointer"
            >
              Upload Photo
            </button>
          </div>

          <div className="flex flex-col gap-2 mt-4">
            <TextField
              type="firstname"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              onBlur={() =>
                setErrors((prev) => ({
                  ...prev,
                  firstName: validateName(firstName),
                }))
              }
              error={errors.firstName}
              maxLength={50}
              required
            />
            <TextField
              type="lastname"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              onBlur={() =>
                setErrors((prev) => ({
                  ...prev,
                  lastName: validateName(lastName),
                }))
              }
              error={errors.lastName}
              maxLength={50}
              required
            />
            <TextField
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              onBlur={() =>
                setErrors((prev) => ({
                  ...prev,
                  email: validateEmail(email),
                }))
              }
              error={errors.email}
              required
            />
            <TextField
              type="phone"
              value={phoneNr}
              onChange={(event) => setPhoneNr(event.target.value)}
              onBlur={() =>
                setErrors((prev) => ({
                  ...prev,
                  phoneNr: validatePhoneNr(phoneNr),
                }))
              }
              error={errors.phoneNr}
              maxLength={20}
              required
            />
            <TextField
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              onBlur={() =>
                setErrors((prev) => ({
                  ...prev,
                  password: validatePassword(password),
                }))
              }
              error={errors.password}
              maxLength={72}
              required
            />
            <TextField
              type="password"
              placeholder="Confirm Password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              onBlur={() =>
                setErrors((prev) => ({
                  ...prev,
                  confirmPassword:
                    confirmPassword === password
                      ? null
                      : "Passwords do not match",
                }))
              }
              error={errors.confirmPassword}
              maxLength={72}
              required
            />
          </div>
          <div className="mt-4">
            <label className="flex items-start gap-2 text-xs">
              <input type="checkbox" className="mt-0.5" required />
              <span>
                I hereby accept the{" "}
                <Link
                  to="/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-medium"
                >
                  terms and services
                </Link>{" "}
                of roundmates
              </span>
            </label>
          </div>
          <div className="mt-4">
            <Button type="submit">Create Account</Button>
          </div>
          <p className="text-center text-sm text-ink-muted mt-4">
            Already have an account?{" "}
            <Link to="/login" className="text-ink font-medium underline">
              Log in now
            </Link>
          </p>
        </form>
      </Card>

      <Modal
        open={isModalOpen}
        onClose={() => setModalOpen(false)}
        category="Profile"
        title="Upload Photo"
      >
        <div className="w-full max-w-lg mx-auto flex flex-col">
          <label
            htmlFor="photo-upload"
            className="w-full rounded-2xl border-2 border-dashed border-border bg-gray-50 hover:bg-green-soft hover:border-green transition-colors cursor-pointer flex flex-col items-center justify-center gap-3 p-10"
            onDragOver={(event) => {
              event.preventDefault();
            }}
            onDrop={(event) => handleFileDrop(event)}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Selected profile picture"
                className="w-32 h-32 rounded-full object-cover"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-green-soft flex items-center justify-center">
                <Camera size={26} className="text-green" />
              </div>
            )}

            <p className="text-ink font-semibold">
              {previewUrl ? "Photo selected" : "Drag your photo here"}
            </p>
            <p className="text-ink-muted text-sm">
              {previewUrl ? (
                "Click to choose a different one"
              ) : (
                <>
                  or{" "}
                  <span className="text-green underline">click to browse</span>
                </>
              )}
            </p>
          </label>
          <input
            id="photo-upload"
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <p className="text-ink-muted text-xs mt-2">JPG or PNG — max. 5 MB</p>
          {pictureError && (
            <p className="text-sm text-loss mt-2">{pictureError}</p>
          )}

          <div className="w-full flex items-center justify-center gap-3 mt-6">
            <Button
              variant="ghost"
              size="normal"
              onClick={() => {
                handleDelete();
              }}
            >
              Delete
            </Button>
            <Button
              variant="primary"
              size="normal"
              onClick={() => {
                setModalOpen(false);
              }}
            >
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
