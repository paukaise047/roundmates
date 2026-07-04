import { Link } from "react-router-dom";
import { useState } from "react";
import { BACKEND_URL } from "../config";
import Card from "../components/ui/Card";
import TextField from "../components/ui/TextField";
import Button from "../components/ui/Button";
import { useToast } from "../hooks/useToast";

export default function ForgotPasswordPage() {
  const showToast = useToast();
  const [email, setEmail] = useState("");
  // Once the request succeeds we swap the form for a confirmation message,
  // since the next step (clicking the email link) happens outside the app.
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    try {
      const rep = await fetch(`${BACKEND_URL}/auth/forgot-password`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (!rep.ok) {
        const body = await rep.json();
        showToast(body.message, false);
        return;
      }

      setSubmitted(true);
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
        {submitted ? (
          // Confirmation view. We keep the message neutral on purpose: the
          // backend never reveals whether the email belongs to an account.
          <div className="text-center">
            <h1 className="text-4xl font-bold mb-4">Check your inbox</h1>
            <p className="text-sm text-ink-muted mb-10">
              If an account exists for that email, we've sent a link to reset
              your password.
            </p>
            <Link to="/login" className="text-ink font-medium underline">
              Back to log in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-4xl font-bold text-center mb-4">
              Forgot Password
            </h1>

            <p className="text-center text-sm text-ink-muted mb-10">
              Enter your email and we'll send you a link to reset your password.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col">
              <TextField
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />

              <div className="mt-6">
                <Button type="submit">Send Reset Link</Button>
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
