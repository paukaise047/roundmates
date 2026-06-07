import { Link } from 'react-router-dom'
import logo from '../assets/logo.svg'
// Navigation bar shown ONLY on the landing page (logged-out look, "Login" button).
// The other pages use AppNav instead. <Link> navigates without a full page reload;
// "Login" stays a placeholder since it has no page yet.
function LandingNav() {
  return (
    <header className="h-16 border-b border-border bg-page">
      {/* Centered content row with the shared max width. */}
      <div className="max-w-content h-full mx-auto px-6 flex items-center gap-8">
        <div className="flex items-center gap-2.5">
          <img src={logo} alt="Roundmates Logo" className="w-7.5 h-7.5" />
          <span className="text-[19px] font-bold">roundmates</span>
        </div>

        {/* mr-auto pushes the links to the left and the login button to the far right. */}
        <nav className="flex gap-7 mr-auto">
          <Link to="/discover" className="text-[15px] text-ink-muted hover:text-ink">Discover</Link>
          <Link to="/games" className="text-[15px] text-ink-muted hover:text-ink">Games</Link>
          <Link to="/friends" className="text-[15px] text-ink-muted hover:text-ink">Friends</Link>
        </nav>

        <a
          href="#"
          className="text-sm font-medium py-2 px-4 border border-border rounded-lg hover:bg-green-soft"
        >
          Login / Account
        </a>
      </div>
    </header>
  )
}

export default LandingNav
