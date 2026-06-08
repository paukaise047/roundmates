import logo from "../../assets/logo.png"
import { Link } from "react-router-dom"

// Minimal nav for the sign-up / login pages: just the logo on the left.
export default function SignUpNav() {
  return (
    <header className="h-16 border-b border-border bg-page">
      {/* Full-width row so the logo sits in the very left corner. */}
      <div className="h-full px-6 flex items-center">
        <Link to="/">
          <img src={logo} alt="roundmates" className="h-15" />
        </Link>
      </div>
    </header>
  )
}
