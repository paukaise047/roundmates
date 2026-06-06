import { Link } from 'react-router-dom'
import Avatar from './Avatar'
import logo from '../assets/logo.svg'

// Navigation bar shown on the logged-in app pages (everything except the landing
// page). Same shell as LandingNav, but shows the user's Avatar instead of a
// "Login" button. <Link> navigates without a full page reload.
// PLACEHOLDER: swap the avatar for the real app-nav Figma design.
export default function AppNav() {
  return (
    <header className="h-16 border-b border-border bg-page">
      {/* Centered content row with the shared max width. */}
      <div className="max-w-content h-full mx-auto px-6 flex items-center gap-8">
        <div className="flex items-center gap-2.5">
          <img src={logo} alt="Roundmates Logo" className="w-7.5 h-7.5" />
          <span className="text-[19px] font-bold">roundmates</span>
        </div>

        {/* mr-auto pushes the links to the left and the avatar to the far right. */}
        <nav className="flex gap-7 mr-auto">
          <Link to="/discover" className="text-[15px] text-ink-muted hover:text-ink">Discover</Link>
          <Link to="/games" className="text-[15px] text-ink-muted hover:text-ink">Games</Link>
          <Link to="/friends" className="text-[15px] text-ink-muted hover:text-ink">Friends</Link>
        </nav>

        <Avatar initials="LK" />
      </div>
    </header>
  )
}
