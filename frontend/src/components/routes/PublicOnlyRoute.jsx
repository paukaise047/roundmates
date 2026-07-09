import { Navigate, Outlet } from "react-router-dom";
import { useUser, useUserLoading, useIsVerified } from "../../hooks/userHooks";

export default function PublicRouteOnly() {
  const user = useUser();
  const isVerified = useIsVerified();
  const loading = useUserLoading();

  if (loading) return null;
  // Verified users (the only case where user is set) don't belong on
  // login/sign-up pages.
  if (user) return <Navigate to="/discover" replace />;
  // Logged in but unverified: keep them on the verify step instead.
  if (isVerified === false) return <Navigate to="/verify-email" replace />;
  return <Outlet />;
}
