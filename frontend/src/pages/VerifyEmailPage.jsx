import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BACKEND_URL } from "../config";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import { useToast } from "../hooks/useToast";
import { useUser, useRefreshUser, useClearUser } from "../hooks/userHooks";

export default function VerifyEmailPage() {
  const showToast = useToast();
  const navigate = useNavigate();
  // Verifying logs the user in (the backend sets the session cookie), so we
  // refresh the shared user and read it back to decide where to forward: the
  // subscription step right after verifying, or into the app otherwise.
  const user = useUser();
  const refreshUser = useRefreshUser();
  const clearUser = useClearUser();

  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  // With a token we verify it; without one we show the "check your inbox"
  // message and let the user resend the link.
  const [status, setStatus] = useState(token ? "verifying" : "no-token");
  const [errorMessage, setErrorMessage] = useState("");
  // Swaps the resend button for a confirmation once we've asked for a new link.
  const [resent, setResent] = useState(false);

  // React 18 StrictMode runs effects twice in development. The verify token can
  // only be used once, so this ref guarantees the request fires exactly once.
  const hasVerified = useRef(false);

  useEffect(() => {
    async function verify() {
      if (!token || hasVerified.current) {
        return;
      }
      hasVerified.current = true;

      try {
        const rep = await fetch(`${BACKEND_URL}/auth/verify-email`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });

        const body = await rep.json();

        if (!rep.ok) {
          setErrorMessage(body.message);
          setStatus("error");
          return;
        }

        showToast(body.message, true);
        setStatus("success");
        // Pull the now-verified session into shared state. The redirect below
        // waits for that to arrive.
        refreshUser();
      } catch {
        setErrorMessage("Could not reach the server. Please try again.");
        setStatus("error");
      }
    }

    verify();
  }, [token, showToast, refreshUser]);

  // A verified session has no reason to sit on the verify page, so forward it
  // away. If we just verified in this tab (status "success"), continue the
  // sign-up flow to the subscription step. Otherwise we're an already-verified
  // session that merely landed here (e.g. a stale tab refreshed after verifying
  // or subscribing in another tab), so send them into the app like a normal
  // verified user and let the routes decide.
  useEffect(() => {
    if (!user) return;
    if (status === "success") {
      navigate("/choose-subscription", { replace: true });
    } else {
      navigate("/discover", { replace: true });
    }
  }, [user, status, navigate]);

  // Leaving for the login page. An unverified session would otherwise be
  // redirected straight back here, so we log out first, clear the session
  // locally (so guards see "logged out" on the next render), then go to /login.
  async function handleBackToLogin() {
    try {
      await fetch(`${BACKEND_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Even if the logout request fails, still clear locally and move on.
    }
    clearUser();
    navigate("/login", { replace: true });
  }

  // Resend uses the session cookie only — no email typed in. That's why it
  // needs a logged-in session; a 401 means there's none.
  async function handleResend() {
    try {
      const rep = await fetch(`${BACKEND_URL}/auth/resend-verification`, {
        method: "POST",
        credentials: "include",
      });

      const body = await rep.json();

      if (rep.status === 401) {
        showToast("Please log in to resend the verification email.", false);
        clearUser();
        navigate("/login", { replace: true });
        return;
      }

      if (!rep.ok) {
        // 400 → already verified, or another error. Show the backend message.
        showToast(body.message, false);
        return;
      }

      showToast(body.message, true);
      setResent(true);
    } catch {
      showToast("Something went wrong, please try again", false);
    }
  }

  return (
    <div className="flex justify-center px-6 py-20">
      <Card className="w-full max-w-md">
        {(status === "verifying" || status === "success") && (
          <div className="text-center">
            <h1 className="text-4xl font-bold mb-4">Verifying your email</h1>
            <p className="text-sm text-ink-muted">
              Just a moment while we confirm your link…
            </p>
          </div>
        )}
        {(status === "no-token" || status === "error") && (
          <div className="text-center">
            <h1 className="text-4xl font-bold mb-4">
              {status === "no-token"
                ? "Check your inbox"
                : "Verification failed"}
            </h1>
            {!resent && (
              <p className="text-sm text-ink-muted mb-10">
                {status === "no-token"
                  ? "We've sent a verification link to your email. Click it to activate your account."
                  : errorMessage}
              </p>
            )}

            {resent ? (
              <p className="text-sm text-ink-muted">
                We've sent a new verification link. Please check your inbox.
              </p>
            ) : (
              <Button type="button" onClick={handleResend}>
                Resend verification email
              </Button>
            )}

            <p className="text-center text-sm text-ink-muted mt-6">
              Already verified?{" "}
              <button
                type="button"
                onClick={handleBackToLogin}
                className="text-ink font-medium underline cursor-pointer"
              >
                Back to log in
              </button>
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
