import { Navigate, Outlet } from "react-router-dom";
import { useUser, useUserLoading } from "../../hooks/userHooks";

export default function PublicRouteOnly() {
  const user = useUser();
  const loading = useUserLoading();
  //console.log("PublicOnlyRoute →", { user, loading });

  if (loading) return null;
  if (user) return <Navigate to="/discover" replace />;
  return <Outlet />;
}
