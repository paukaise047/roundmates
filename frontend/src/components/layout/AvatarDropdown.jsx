import { Link, useNavigate } from "react-router-dom";
import { useRefreshUser, useUser } from "../../hooks/userHooks.jsx";
import { BACKEND_URL } from "../../config.js";

export default function AvatarDropdown({ onClose }) {
  const navigate = useNavigate();
  const refreshUser = useRefreshUser();

  const user = useUser();
  const handleLogout = () => {
    const logout = async () => {
      const res = await fetch(`${BACKEND_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        const body = await res.json();
        console.log({ message: body });
        return;
      }

      refreshUser();
      navigate("/", { replace: true });
    };

    logout();
  };

  return (
    <div className="fixed right-4 top-16 w-60 bg-white border border-border rounded-xl shadow-lg py-2 z-50">
      <div className="px-3.5 py-3">
        <p className="text-sm font-bold text-ink">
          {user ? `${user?.firstName} ${user?.lastName}` : "…"}
        </p>
        <p className="text-xs text-ink-muted">{user ? user.email : "…"}</p>
      </div>

      <div className="h-px bg-border my-1" />

      <Link
        to="/profile"
        onClick={onClose}
        className="block px-3.5 py-2.5 text-sm text-ink hover:bg-green-soft"
      >
        Profile
      </Link>
      <Link
        to="/settings"
        onClick={onClose}
        className="block px-3.5 py-2.5 text-sm text-ink hover:bg-green-soft"
      >
        Settings
      </Link>
      <div className="h-px bg-border my-1" />

      <button
        className="w-full text-left px-3.5 py-2.5 text-sm text-loss hover:bg-green-soft"
        onClick={handleLogout}
      >
        Sign out
      </button>
    </div>
  );
}
