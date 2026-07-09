import { Outlet, useLocation } from "react-router-dom";
import SignUpNav from "../components/layout/SignUpNav";
import { useUser } from "../hooks/userHooks";
import AppNav from "../components/layout/AppNav";
import Footer from "../components/layout/Footer";

export default function SignUpLayout() {
  const user = useUser();
  // The verify-email page is a focused action page, so we hide the footer
  // there while keeping it on the other information pages.
  const location = useLocation();
  const hideFooter = location.pathname === "/verify-email";

  return (
    <div className="min-h-screen flex flex-col">
      {!user ? <SignUpNav /> : <AppNav pictureVersion={0} />}
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
      {!hideFooter && <Footer />}
    </div>
  );
}
