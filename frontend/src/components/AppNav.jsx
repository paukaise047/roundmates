import Avatar from './Avatar'

// Navigation bar shown on the logged-in app pages (everything except the landing
// page). Same shell as LandingNav, but shows the user's Avatar instead of a
// "Login" button. Links are placeholders (href="#") until those routes exist.
// PLACEHOLDER: swap links/avatar for the real app-nav Figma design.
export default function AppNav() {
  return (
    <header className="h-16 border-b border-border bg-page">
      {/* Centered content row with the shared max width. */}
      <div className="max-w-content h-full mx-auto px-6 flex items-center gap-8">
        <div className="flex items-center gap-2.5">
          <span className="w-7.5 h-7.5 rounded-lg bg-green-dark text-white font-bold flex items-center justify-center">
            R
          </span>
          <span className="text-[19px] font-bold">roundmates</span>
        </div>

        {/* mr-auto pushes the links to the left and the avatar to the far right. */}
        <nav className="flex gap-7 mr-auto">
          <a href="#" className="text-[15px] text-ink-muted hover:text-ink">Discover</a>
          <a href="#" className="text-[15px] text-ink-muted hover:text-ink">Games</a>
          <a href="#" className="text-[15px] text-ink-muted hover:text-ink">Friends</a>
        </nav>

        <Avatar initials="LK" />
      </div>
    </header>
  )
}
