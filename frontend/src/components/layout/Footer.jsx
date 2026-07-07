// Footer shown at the bottom of the app pages.
// PLACEHOLDER: replace the links/text with the real footer Figma design.
function Footer() {
  return (
    <footer className="border-t border-border bg-page mt-6">
      <div className="max-w-content mx-auto px-6 py-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-sm text-ink-muted">
        <span>© 2026 roundmates</span>
        <nav className="flex gap-6">
          <a href="#" className="hover:text-ink">
            About
          </a>
          <a href="#" className="hover:text-ink">
            Privacy
          </a>
          <a href="#" className="hover:text-ink">
            Contact
          </a>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
