import { useState } from "react";
import { Mail, Lock, User, Phone, Eye, EyeOff } from "lucide-react";

export default function TextField({ type = "email", error, ...rest }) {
  const [showPassword, setShowPassword] = useState(false);

  const icons = {
    email: Mail,
    password: Lock,
    firstname: User,
    lastname: User,
    phone: Phone,
  };

  const placeholders = {
    email: "Email",
    password: "Password",
    firstname: "First Name",
    lastname: "Last Name",
    phone: "Phone",
  };

  const autocompletes = {
    email: "email",
    password: "current-password",
    firstname: "given-name",
    lastname: "family-name",
    phone: "tel",
  };

  // The real HTML input type for each field. 'firstname'/'lastname' aren't
  // valid input types (they'd fall back to 'text' anyway), and 'phone' needs
  // 'tel' so mobile browsers show the numeric keypad.
  const inputTypes = {
    email: "email",
    password: "password",
    firstname: "text",
    lastname: "text",
    phone: "tel",
  };

  const isPassword = type === "password";
  // A revealed password shows as plain 'text'; otherwise use the mapped type.
  const inputType = isPassword && showPassword ? "text" : inputTypes[type];
  const LeadingIcon = icons[type];

  return (
    <div className="w-full">
      {/* This inner wrapper is the positioning context for the icons, so the
          error message below does not shift them off-center. */}
      <div className="relative w-full">
        {/* Leading icon, pinned to the left and vertically centered. */}
        <LeadingIcon
          className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
          size={22}
        />

        <input
          type={inputType}
          name={type}
          placeholder={placeholders[type]}
          autoComplete={autocompletes[type]}
          className={`w-full rounded-xl border py-4 pl-12 pr-12 text-base placeholder:text-ink-muted focus:outline-none ${
            error ? "border-loss" : "border-border focus:border-green-dark"
          }`}
          {...rest}
        />

        {/* Eye toggle only shows for password fields. */}
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-muted"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff size={22} /> : <Eye size={22} />}
          </button>
        )}
      </div>

      {/* Inline error message, shown only when the parent passes one. */}
      {error && <p className="text-sm text-loss mt-1">{error}</p>}
    </div>
  );
}
