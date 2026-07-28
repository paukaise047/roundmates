import logo from "../../assets/logo.svg";
import { Link } from "react-router-dom";

// Minimal nav for the sign-up / login pages: just the logo on the left.
export default function SubscriptionNav() {
  return (
    <header className="h-16 border-b border-border bg-white">
      <div className="max-w-content h-full mx-auto px-6 flex items-center gap-8">
        <Link to="/discover">
          <div className="flex items-center gap-2.5">
            <img src={logo} alt="Roundmates Logo" className="w-7.5 h-7.5" />
            <span className="text-[19px] font-bold text-green-dark">
              roundmates
            </span>
          </div>
        </Link>
      </div>
    </header>
  );
}
