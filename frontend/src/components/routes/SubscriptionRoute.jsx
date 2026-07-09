import { Navigate, Outlet } from "react-router-dom";
import { useUser, useUserLoading, useIsVerified } from "../../hooks/userHooks";

// Guards the subscription pages. Unlike ProtectedRoute, it lets a logged-in
// user through even if their email isn't verified yet, so the redirect right
// after verifying can land here without bouncing. Only fully logged-out
// visitors are sent to /login.
export default function SubscriptionRoute() {
  const user = useUser();
  const isVerified = useIsVerified();
  const loading = useUserLoading();

  if (loading && !user) return null;

  // Logged out means: no verified user AND no known unverified session.
  // isVerified === false is an unverified-but-logged-in session, which we
  // deliberately let through, so only redirect when it isn't false.
  if (!user && isVerified !== false) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
