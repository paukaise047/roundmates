import { Link } from "react-router-dom";
import { useState } from "react";
import { BACKEND_URL } from "../config";
import Card from "../components/ui/Card";
import TextField from "../components/ui/TextField";
import Button from "../components/ui/Button";
import { useRefreshUser } from "../hooks/userHooks";
import { useToast } from "../hooks/useToast";

export default function LoginPage() {
  const refreshUser = useRefreshUser();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const showToast = useToast();

  async function handleSubmit(event) {
    event.preventDefault();
    try {
      const rep = await fetch(`${BACKEND_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      const body = await rep.json();

      if (!rep.ok) {
        showToast(body.message, false);
        return;
      }

      refreshUser();
      // No navigation, the route protection handles this
    } catch {
      showToast("Could not reach the server. Please try again.", false);
    }
  }

  return (
    <div className="flex justify-center px-6 py-20">
      <Card className="w-full max-w-md">
        <h1 className="text-4xl font-bold text-center mb-10">Log In</h1>

        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="flex flex-col gap-4">
            <TextField
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <TextField
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <Link
            to="/forgot-password"
            className="self-start mt-3 text-sm text-ink-muted underline"
          >
            Forgot Password?
          </Link>

          <div className="mt-6">
            <Button type="submit">Log In</Button>
          </div>
        </form>

        <p className="text-center text-sm text-ink-muted mt-6">
          New to roundmates?{" "}
          <Link to="/create-account" className="text-ink font-medium underline">
            Sign up now
          </Link>
        </p>
      </Card>
    </div>
  );
}
