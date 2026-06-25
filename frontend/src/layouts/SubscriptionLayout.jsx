import { Outlet } from "react-router-dom";
import SubscriptionNav from "../components/layout/SubscriptionNav";

export default function SubscriptionLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <SubscriptionNav />
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
    </div>
  );
}
