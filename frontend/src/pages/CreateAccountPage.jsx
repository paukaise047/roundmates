import { useState } from "react"
import { Link } from "react-router-dom"
import { Camera } from "lucide-react"
import Card from "../components/Card"
import TextField from "../components/TextField"
import Button from "../components/Button"
import Modal from "../components/Modal"

export default function CreateAccountPage(){
    // Whether the upload popup is open.
    const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false)
    // The chosen image, ready to show as a preview (null until one is picked).
    const [photoUrl, setPhotoUrl] = useState(null)

    function handleSubmit(event) {
        event.preventDefault()
    }

    function handleFileChange(event) {
        // files is a list; we only allow one photo, so take the first.
        const file = event.target.files[0]
        if (!file) return
        // createObjectURL makes a temporary in-browser URL for the file so we
        // can preview it without uploading anywhere yet.
        setPhotoUrl(URL.createObjectURL(file))
    }

    return (
        <div className="flex justify-center px-6 py-20">
            <Card className="w-full max-w-md">
                <h1 className="text-4xl font-bold text-center mb-10">Create Account</h1>

                <form onSubmit={handleSubmit} className="flex flex-col">
                    {/* Profile photo: a round button that opens the upload popup. */}
                    <div className="flex flex-col items-center gap-2 mb-8">
                        <button
                            type="button"
                            onClick={() => setIsPhotoModalOpen(true)}
                            className="w-24 h-24 rounded-full bg-green-soft flex items-center justify-center overflow-hidden"
                        >
                            {photoUrl ? (
                                <img src={photoUrl} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                <Camera className="text-green-dark" size={32} />
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsPhotoModalOpen(true)}
                            className="text-sm text-ink-muted underline"
                        >
                            Upload Photo
                        </button>
                    </div>

                    {/* The two fields sit close together. */}
                    <div className="flex flex-col gap-4">

                    </div>


                    <div className="mt-6">
                        <Button type="submit">Create Account</Button>
                    </div>
                </form>
            </Card>

            <Modal
                isOpen={isPhotoModalOpen}
                onClose={() => setIsPhotoModalOpen(false)}
                title="Upload Photo"
            >
                <div className="flex flex-col items-center gap-4">
                    {photoUrl && (
                        <img
                            src={photoUrl}
                            alt="Preview"
                            className="w-32 h-32 rounded-full object-cover"
                        />
                    )}

                    {/* A <label> wrapping a hidden file input: clicking the label
                        opens the file picker, so we don't need a ref. */}
                    <label className="cursor-pointer rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-green-soft">
                        Choose Image
                        <input
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            className="hidden"
                        />
                    </label>

                    <Button type="button" onClick={() => setIsPhotoModalOpen(false)}>
                        Done
                    </Button>
                </div>
            </Modal>
        </div>
    )
}