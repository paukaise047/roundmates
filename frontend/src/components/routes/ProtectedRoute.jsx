import { Navigate, Outlet } from "react-router-dom";
import { useUser, useUserLoading } from "../../hooks/userHooks";

export default function ProtectedRoute() {
  const user = useUser();
  const loading = useUserLoading();

  // while loading do nothing
  if (loading && !user) return null;

  // replace history entry so back doesn't return to protected page.
  if (!user) return <Navigate to="/login" replace />;

  return <Outlet />;
}
