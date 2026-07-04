import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useState } from "react";
import { BACKEND_URL } from "../config";
import Card from "../components/ui/Card";
import TextField from "../components/ui/TextField";
import Button from "../components/ui/Button";
import { useToast } from "../hooks/useToast";

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const showToast = useToast();
  // The reset link the backend e-mails looks like /reset-password?token=abc123,
  // so we read that token out of the URL's query string.
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    // The only check we do on the client: that the two fields match. The
    // backend owns the real password rules (length, type) and sends back a
    // message if they fail, so we don't duplicate that logic here.
    if (password !== confirmPassword) {
      showToast("Passwords do not match", false);
      return;
    }

    try {
      const rep = await fetch(`${BACKEND_URL}/auth/reset-password`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const body = await rep.json();

      if (!rep.ok) {
        showToast(body.message, false);
        return;
      }

      showToast(body.message, true);
      navigate("/login", { replace: true });
    } catch (error) {
      // fetch only throws when the request never completes (server down, no
      // internet). Tell the user instead of failing silently.
      console.log({ message: error });
      showToast("Something went wrong, please try again", false);
    }
  }

  return (
    <div className="flex justify-center px-6 py-20">
      <Card className="w-full max-w-md">
        {!token ? (
          // No token in the URL means this isn't a real reset link, so there's
          // nothing to submit. Show a dead end instead of a form that can only
          // fail.
          <div className="text-center">
            <h1 className="text-4xl font-bold mb-4">Invalid link</h1>
            <p className="text-sm text-ink-muted mb-10">
              This password reset link is invalid or incomplete. Please request
              a new one.
            </p>
            <Link
              to="/forgot-password"
              className="text-ink font-medium underline"
            >
              Request a new link
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-4xl font-bold text-center mb-10">
              Reset Password
            </h1>

            <form onSubmit={handleSubmit} className="flex flex-col">
              <div className="flex flex-col gap-4">
                <TextField
                  type="password"
                  autoComplete="new-password"
                  placeholder="New Password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <TextField
                  type="password"
                  name="confirm-password"
                  autoComplete="new-password"
                  placeholder="Confirm New Password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </div>

              <div className="mt-6">
                <Button type="submit">Reset Password</Button>
              </div>
            </form>

            <p className="text-center text-sm text-ink-muted mt-6">
              Remembered it?{" "}
              <Link to="/login" className="text-ink font-medium underline">
                Back to log in
              </Link>
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
