import { Link } from "react-router-dom"

// The other pages use AppNav instead. Links are placeholders (href="#") for now.
export default function SignUpNav() {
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

        {/* mr-auto pushes the links to the left and the login button to the far right. */}
        <nav className="flex gap-7 mr-auto">
          <a href="#" className="text-[15px] text-ink-muted hover:text-ink">Discover</a>
          <a href="#" className="text-[15px] text-ink-muted hover:text-ink">Games</a>
          <a href="#" className="text-[15px] text-ink-muted hover:text-ink">Friends</a>
        </nav>

        <Link
          to="/login"
          className="text-sm font-medium py-2 px-4 border border-border rounded-lg hover:bg-green-soft"
        >
          Login / Account
        </Link>
      </div>
    </header>
  )
}