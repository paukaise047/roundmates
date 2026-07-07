import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useUser, useUserLoading } from "../hooks/userHooks";

export default function RequireAuth() {
  const user = useUser();
  const loading = useUserLoading();
  const location = useLocation();

  // Wait for the /users/me check in UserProvider to finish before deciding.
  // Without this, a logged-in user reloading a page would be wrongly redirected.
  if (loading) return null;

  // Logged out: go to /login. `state.from` remembers where they wanted to go,
  // so LoginPage can send them back after a successful login. `replace` keeps
  // the protected URL out of history so Back doesn't bounce here again.
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Logged in: render whatever child route matched (MainLayout + its page).
  return <Outlet />;
}
