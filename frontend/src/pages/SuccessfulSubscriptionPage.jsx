import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Card from "../components/ui/Card.jsx";
import { BACKEND_URL } from "../config.js";
import { useRefreshUser } from "../hooks/userHooks.jsx";

const REDIRECT_DELAY_MS = 5000;

export default function SuccessfulSubscriptionPage() {
  const [status, setStatus] = useState("loading"); // "loading" | "success" | "error"
  const navigate = useNavigate();
  const refreshUser = useRefreshUser();

  //Confirm the subscription with the backend (runs once on mount).
  useEffect(() => {
    const confirmSubscription = async () => {
      const sessionId = new URLSearchParams(window.location.search).get(
        "sessionId",
      );
      if (!sessionId) {
        setStatus("error");
        return;
      }
      try {
        const res = await fetch(
          `${BACKEND_URL}/subscriptions/upgradeSubscription/${sessionId}`,
          {
            method: "POST",
            credentials: "include",
          },
        );
        if (!res.ok) {
          throw new Error(`Server returned ${res.status}`);
        }
        setStatus("success");
        refreshUser();
      } catch (error) {
        console.error(error.message);
        setStatus("error");
      }
    };
    confirmSubscription();
  }, [refreshUser]);

  // Once we're successful, auto-forward to /discover after a short wait.
  useEffect(() => {
    if (status !== "success") return;
    const timer = setTimeout(() => navigate("/discover"), REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [status, navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Card className="flex max-w-md flex-col items-center text-center">
        {status === "loading" && (
          <>
            {/* Tailwind's spin utility on a ring with one transparent side */}
            <div className="h-14 w-14 animate-spin rounded-full border-4 border-green-soft border-t-green-dark" />
            <h1 className="mt-6 text-2xl font-bold text-green-dark">
              Confirming your subscription…
            </h1>
            <p className="mt-2 text-ink-muted">This will only take a moment.</p>
          </>
        )}

        {status === "success" && (
          <>
            <div className="check-badge flex h-24 w-24 items-center justify-center rounded-full bg-green-soft">
              {/* viewBox is 52x52; the circle (r=26) and tick are stroked and
                  animated by the .check-circle / .check-tick classes in CSS. */}
              <svg
                className="h-16 w-16"
                viewBox="0 0 52 52"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle
                  className="check-circle text-green"
                  cx="26"
                  cy="26"
                  r="24"
                />
                <path
                  className="check-tick text-green-dark"
                  d="M16 27l7 7 14-14"
                />
              </svg>
            </div>
            <h1 className="mt-6 text-3xl font-bold text-green-dark">
              Welcome to Premium!
            </h1>
            <p className="mt-3 text-ink-muted">
              Your upgrade was successful. Taking you to Discover…
            </p>
          </>
        )}

        {status === "error" && (
          <>
            <h1 className="text-2xl font-bold text-loss">
              We couldn't confirm your subscription
            </h1>
            <p className="mt-3 text-ink-muted">
              Something went wrong. Please try again or contact support.
            </p>
            <p className="mt-6 text-sm font-medium text-ink-muted underline">
              <Link to="/discover">Continue to Discover</Link>
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
