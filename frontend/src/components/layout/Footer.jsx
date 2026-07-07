import { Link } from "react-router-dom";

// Footer shown at the bottom of the app pages.
function Footer() {
  return (
    <footer className="border-t border-border bg-page mt-6">
      <div className="max-w-content mx-auto px-6 py-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-sm text-ink-muted">
        <span>© 2026 roundmates</span>
        <nav className="flex gap-6">
          <Link to="/about" className="hover:text-ink">
            About
          </Link>
          <Link to="/terms" className="hover:text-ink">
            Terms and Services
          </Link>
          <Link to="/privacy" className="hover:text-ink">
            Privacy
          </Link>
          <Link to="/contact" className="hover:text-ink">
            Contact
          </Link>
          <Link to="/faq" className="hover:text-ink">
            FAQ
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
