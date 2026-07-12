import { Link } from "react-router-dom";
import logo from "../../assets/logo.svg";

// Navigation bar shown ONLY on the landing page (logged-out look, "Login" button).
function LandingNav() {
  return (
    <header className="h-16 border-b border-border bg-white">
      <div className="max-w-content h-full mx-auto px-6 flex items-center gap-8">
        <div className="flex items-center gap-2.5 mr-auto">
          <img src={logo} alt="Roundmates Logo" className="w-7.5 h-7.5" />
          <span className="text-[19px] font-bold text-green-dark">
            roundmates
          </span>
        </div>

        <Link
          to="/login"
          className="text-sm font-medium py-2 px-4 border border-border rounded-lg hover:bg-green-soft"
        >
          Login / Account
        </Link>
      </div>
    </header>
  );
}

export default LandingNav;
