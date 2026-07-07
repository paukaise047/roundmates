import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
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
  // Whether the mobile hamburger panel (Discover/Games/Friends/Leaderboard) is open.
  // Only used below the md breakpoint — the desktop row shows the links directly.
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const user = useUser();

  // Reference to the dropdown wrapper so we can detect outside clicks
  const dropdownRef = useRef(null);
  // Same pattern, for the mobile nav panel + its toggle button.
  const mobileNavRef = useRef(null);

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

  // Close the mobile nav panel when clicking outside it — same pattern as above.
  useEffect(() => {
    function handleClickOutside(event) {
      if (mobileNavRef.current && !mobileNavRef.current.contains(event.target)) {
        setMobileNavOpen(false);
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

        {/* Desktop links — hidden below md, where the hamburger panel takes over.
            mr-auto pushes the links to the left and the avatar to the far right. */}
        <nav className="hidden md:flex gap-7 mr-auto">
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

        {/* Hamburger toggle — only shown below md. ml-auto pushes it to the far
            right (taking over the desktop nav's mr-auto role) since the <nav>
            above is hidden here. */}
        <div ref={mobileNavRef} className="md:hidden ml-auto relative">
          <button
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="p-1 text-ink-muted hover:text-ink cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileNavOpen ? <X size={24} /> : <Menu size={24} />}
          </button>

          {/* Panel with the same 4 links, stacked. Clicking a link navigates and
              closes the panel; absolute positioning keeps it from pushing the
              rest of the page down. */}
          {mobileNavOpen && (
            <nav className="absolute right-0 top-full mt-2 w-48 bg-page border border-border rounded-xl shadow-card py-2 flex flex-col z-20">
              <Link
                to="/discover"
                onClick={() => setMobileNavOpen(false)}
                className="px-4 py-2.5 text-[15px] text-ink-muted hover:text-ink hover:bg-surface"
              >
                Discover
              </Link>
              <Link
                to="/games"
                onClick={() => setMobileNavOpen(false)}
                className="px-4 py-2.5 text-[15px] text-ink-muted hover:text-ink hover:bg-surface"
              >
                Games
              </Link>
              <Link
                to="/friends"
                onClick={() => setMobileNavOpen(false)}
                className="px-4 py-2.5 text-[15px] text-ink-muted hover:text-ink hover:bg-surface"
              >
                Friends
              </Link>
              <Link
                to="/leaderboard"
                onClick={() => setMobileNavOpen(false)}
                className="px-4 py-2.5 text-[15px] text-ink-muted hover:text-ink hover:bg-surface"
              >
                Leaderboard
              </Link>
            </nav>
          )}
        </div>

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
