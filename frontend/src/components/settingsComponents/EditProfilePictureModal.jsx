import { useState } from "react";
import { Camera } from "lucide-react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import { BACKEND_URL } from "../../config";
import { useToast } from "../../hooks/useToast";

// The "Change Profile Picture" popup used on the Settings page. It mirrors the
// upload modal on the Create Account page, but instead of just holding the file
// in memory it uploads it straight to the backend.
// Props:
//   open       — whether the modal is shown (owned by the parent page)
//   onClose    — called when the modal should close
//   onUploaded — called after a successful upload so the parent can refresh the
//                displayed picture (cache-busting)
export default function EditProfilePictureModal({ open, onClose, onUploaded }) {
  const max_file_size = 5 * 1024 * 1024; // 5 MB, same limit the backend enforces
  const showToast = useToast();

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");

  // Shared by the file picker and drag-and-drop. We check type and size on the
  // client for quick feedback; the backend re-checks both as the real gate.
  function selectFile(selectedFile) {
    if (!selectedFile) return;
    if (!selectedFile.type.startsWith("image/")) {
      showToast("Please choose an image file.", false);
      return;
    }
    if (selectedFile.size > max_file_size) {
      showToast("The image must be 5 MB or smaller.", false);
      return;
    }

    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));
  }

  function handleFileChange(event) {
    selectFile(event.target.files[0]);
  }

  function handleFileDrop(event) {
    event.preventDefault();
    selectFile(event.dataTransfer.files[0]);
  }

  // Clear the current selection and close, discarding any chosen file.
  function handleClose() {
    setFile(null);
    setPreviewUrl("");
    onClose();
  }

  async function handleSave() {
    if (!file) return; // nothing chosen yet, so there is nothing to upload

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`${BACKEND_URL}/settings/update-profile-picture`, {
        method: "PUT",
        credentials: "include",
        body: formData, // no Content-Type header: the browser sets the boundary
      });

      if (!res.ok) {
        const data = await res.json();
        showToast(data.message || "Could not upload the picture.", false);
        return;
      }

      onUploaded(); // bump the ?t= query so the <img> reloads the new picture
      handleClose();
    } catch (error) {
      console.log({ message: error });
      showToast("Something went wrong, please try again", false);
    }
  }

  const footer = (
    <div className="w-full flex items-center justify-center gap-3">
      <Button variant="ghost" size="normal" onClick={handleClose}>
        Cancel
      </Button>
      <Button variant="primary" size="normal" onClick={handleSave}>
        Save
      </Button>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={handleClose}
      category="Profile"
      title="Change Profile Picture"
      footer={footer}
    >
      <div className="w-full max-w-lg mx-auto flex flex-col">
        <label
          htmlFor="settings-photo-upload"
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
                or <span className="text-green underline">click to browse</span>
              </>
            )}
          </p>
        </label>
        <input
          id="settings-photo-upload"
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <p className="text-ink-muted text-xs mt-2">JPG or PNG — max. 5 MB</p>
      </div>
    </Modal>
  );
}
