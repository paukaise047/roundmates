import { Outlet } from "react-router-dom";
import SignUpNav from "../components/layout/SignUpNav";
import { useUser } from "../hooks/userHooks";
import AppNav from "../components/layout/AppNav";
import Footer from "../components/layout/Footer";

export default function SignUpLayout() {
  const user = useUser();

  return (
    <div className="min-h-screen flex flex-col">
      {!user ? <SignUpNav /> : <AppNav pictureVersion={0} />}
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
