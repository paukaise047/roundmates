import { useState } from "react";
import { Outlet } from "react-router-dom";
import AppNav from "../components/layout/AppNav"
import Footer from "../components/layout/Footer";

export default function MainLayout(){
    // Cache-busting counter for profile pictures. It lives here because both the
    // navbar (AppNav) and the pages inside <Outlet/> (e.g. Settings) need it.
    // A page calls bumpPicture() after an upload; the changed number makes every
    // avatar's ?t= URL different, so the browser reloads the new image.
    const [pictureVersion, setPictureVersion] = useState(0);
    const bumpPicture = () => setPictureVersion((v) => v + 1);

    return(
        <div className="min-h-screen flex flex-col">
            <AppNav pictureVersion={pictureVersion} />
            <main className="flex-1">
                <Outlet context={{ pictureVersion, bumpPicture }} />
            </main>
            <Footer />
        </div>
    )
}