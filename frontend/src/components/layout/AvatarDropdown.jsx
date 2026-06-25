import Avatar from "../ui/Avatar";
import { Link, useNavigate } from "react-router-dom";
import { useRefreshUser, useUser } from "../../hooks/userHooks.jsx";
import { BACKEND_URL } from "../../config.js";

//This component still contains dummy data -> To be replaced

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
    <div className="absolute right-0 top-0 w-60 bg-white border border-[#e6e6e6] rounded-xl shadow-lg py-2 z-50">
      <div className="flex items-center justify-between gap-2.5 pl-3.5 pr-2 h-16">
        <div>
          <p className="text-sm font-bold text-[#101814]">
            {user ? `${user?.firstName} ${user?.lastName}` : "…"}
          </p>
          <p className="text-xs text-[#666]">{user ? user.email : "…"}</p>
        </div>
        <Avatar
          initials={`${user.firstName[0]}${user.lastName[0]}`}
          src={user ? `/api/users/${user.id}/picture` : undefined}
          size={36}
        />
      </div>

      <div className="h-px bg-[#e6e6e6] my-1" />

      <Link
        to="/profile"
        onClick={onClose}
        className="block px-3.5 py-2.5 text-sm text-[#101814] hover:bg-green-soft"
      >
        Profile
      </Link>
      <Link
        to="/settings"
        onClick={onClose}
        className="block px-3.5 py-2.5 text-sm text-[#101814] hover:bg-green-soft"
      >
        Settings
      </Link>

      <div className="h-px bg-[#e6e6e6] my-1" />

      <button
        className="w-full text-left px-3.5 py-2.5 text-sm text-[#b83838] hover:bg-green-soft"
        onClick={handleLogout}
      >
        Sign out
      </button>
    </div>
  );
}
