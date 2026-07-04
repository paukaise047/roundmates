import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import AvatarDropdown from "./AvatarDropdown";
import logo from "../../assets/logo.svg";
import Avatar from "../ui/Avatar";
import { useUser } from "../../hooks/userHooks";
import { BACKEND_URL } from "../../config";

// Navigation bar shown on the logged-in app pages (everything except the landing
// page). Same shell as LandingNav, but shows the user's Avatar instead of a
// "Login" button. <Link> navigates without a full page reload.
export default function AppNav({ pictureVersion }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const user = useUser();

  // Reference to the dropdown wrapper so we can detect outside clicks
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="h-16 border-b border-border bg-page">
      {/* Centered content row with the shared max width. */}
      <div className="max-w-content h-full mx-auto px-6 flex items-center gap-8">
        <div className="flex items-center gap-2.5">
          <img src={logo} alt="Roundmates Logo" className="w-7.5 h-7.5" />
          <span className="text-[19px] font-bold text-green-dark">
            roundmates
          </span>
        </div>

        {/* mr-auto pushes the links to the left and the avatar to the far right. */}
        <nav className="flex gap-7 mr-auto">
          <Link
            to="/discover"
            className="text-[15px] text-ink-muted hover:text-ink"
          >
            Discover
          </Link>
          <Link
            to="/games"
            className="text-[15px] text-ink-muted hover:text-ink"
          >
            Games
          </Link>
          <Link
            to="/friends"
            className="text-[15px] text-ink-muted hover:text-ink"
          >
            Friends
          </Link>
          <Link
            to="/leaderboard"
            className="text-[15px] text-ink-muted hover:text-ink"
          >
            Leaderboard
          </Link>
        </nav>

        {/* Dropdown anchor: ref for outside-click detection, relative for absolute positioning */}
        <div className="relative -mr-2" ref={dropdownRef}>
          <button
            onClick={() => setMenuOpen((prev) => !prev)}
            className="cursor-pointer"
          >
            <Avatar
              initials={user ? `${user.firstName[0]}${user.lastName[0]}` : ""}
              src={
                user
                  ? `${BACKEND_URL}/users/${user.id}/picture?t=${pictureVersion}`
                  : undefined
              }
              size={36}
            />
          </button>
          {menuOpen && <AvatarDropdown onClose={() => setMenuOpen(false)} />}
        </div>
      </div>
    </header>
  );
}
