import './Nav.css'

// Top navigation bar. The links are placeholders (href="#") for now because
// we don't have routing or other pages yet — they will become real routes later.
function Nav() {
  return (
    <header className="nav">
      <div className="nav-inner">
        <div className="nav-brand">
          <span className="nav-logo">R</span>
          <span className="nav-wordmark">roundmates</span>
        </div>

        <nav className="nav-links">
          <a href="#">Discover</a>
          <a href="#">Games</a>
          <a href="#">Friends</a>
        </nav>

        <a href="#" className="nav-login">Login / Account</a>
      </div>
    </header>
  )
}

export default Nav
