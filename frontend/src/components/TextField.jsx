import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';

export default function TextField({ type = 'email', ...rest }) {
    // For password fields we let the user toggle between hidden/visible text.
    // `useState` gives us a value (`showPassword`) and a setter to flip it.
    const [showPassword, setShowPassword] = useState(false);

    // Pick the leading icon and placeholder based on the `type` prop.
    const icons = {
        email: Mail,
        password: Lock,
    };
    const placeholders = {
        email: 'Email',
        password: 'Password',
    };

    const isPassword = type === 'password';
    // The actual <input> type: a password field becomes 'text' when revealed.
    const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;
    const LeadingIcon = icons[type];

    return (
        <div className="relative w-full">
            {/* Leading icon, pinned to the left and vertically centered. */}
            <LeadingIcon
                className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
                size={22}
            />

            <input
                type={inputType}
                placeholder={placeholders[type]}
                className="w-full rounded-xl border border-border py-4 pl-12 pr-12 text-base placeholder:text-ink-muted focus:border-green-dark focus:outline-none"
                {...rest}
            />

            {/* Eye toggle only shows for password fields. */}
            {isPassword && (
                <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-muted"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                    {showPassword ? <EyeOff size={22} /> : <Eye size={22} />}
                </button>
            )}
        </div>
    );
}
