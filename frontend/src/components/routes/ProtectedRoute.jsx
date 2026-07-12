import { Navigate, Outlet } from "react-router-dom";
import { useUser, useUserLoading, useIsVerified } from "../../hooks/userHooks";

export default function ProtectedRoute() {
  const user = useUser();
  const isVerified = useIsVerified();
  const loading = useUserLoading();

  // while loading do nothing
  if (loading && !user) return null;

  // Logged in but email not verified -> send them to the page that lets them
  // verify (and resend the link). Only "false" means unverified
  if (isVerified === false) return <Navigate to="/verify-email" replace />;

  // Logged out -> replace history entry so back doesn't return to protected page.
  if (!user) return <Navigate to="/login" replace />;

  return <Outlet />;
}
