import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { BACKEND_URL } from "../config";
import { useUser, useUserLoading } from "../hooks/userHooks";
import JoinGameModal from "../components/games/JoinGameModal";

// The public page a shared game link (/join/:id) points at. It has two jobs:
//   - Logged-in visitor: hand off to the normal Discover flow, which opens the
//     full, interactive Join popup.
//   - Logged-out visitor: fetch the game's public details and show the Join
//     popup as a blurred preview. Pressing "Log in to join" (inside the modal)
//     sends them to login and resumes the join afterwards.
export default function JoinGamePage() {
  // The game id from the URL, e.g. /join/abc123 → id = "abc123".
  const { id } = useParams();
  const user = useUser();
  const loading = useUserLoading();
  const navigate = useNavigate();

  // The fetched game (logged-out preview), or null until it loads.
  const [game, setGame] = useState(null);
  // True if the game couldn't be loaded (bad id, full, or gone).
  const [notFound, setNotFound] = useState(false);

  // Logged-in visitors get the real modal on Discover: it reads ?join=<id> and
  // opens that game's Join popup. replace: true so the back button skips this
  // hand-off page. Runs whenever we know the user is logged in.
  useEffect(() => {
    if (!loading && user) {
      navigate(`/discover?join=${id}`, { replace: true });
    }
  }, [loading, user, id, navigate]);

  // Logged-out visitors: load the game's public details for the preview. We wait
  // until auth has resolved (loading is false) and skip entirely if there's a
  // user (we're redirecting them above). No credentials — the endpoint is public.
  useEffect(() => {
    if (loading || user) return;
    async function loadGame() {
      try {
        const response = await fetch(`${BACKEND_URL}/games/${id}`);
        if (!response.ok) {
          throw new Error("Request failed");
        }
        setGame(await response.json());
      } catch {
        setNotFound(true);
      }
    }
    loadGame();
  }, [loading, user, id]);

  // While auth is still resolving, or we're redirecting a logged-in user, show
  // nothing rather than flashing the preview.
  if (loading || user) return null;

  // A full-screen branded backdrop; the Join modal (or the error) sits on top.
  return (
    <div className="min-h-screen bg-green-soft flex items-center justify-center p-4">
      {notFound ? (
        <div className="text-center">
          <p className="text-lg font-semibold text-ink">
            This game isn’t available anymore.
          </p>
          <Link
            to="/"
            className="inline-block mt-4 text-sm font-semibold text-green-dark hover:underline"
          >
            Go to homepage
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm text-ink-muted">Loading game…</p>
          {/* JoinGameModal blurs the players and shows a "Log in to join" button
              on its own when there's no logged-in user (see JoinGameModal). */}
          <JoinGameModal
            open={game !== null}
            game={game}
            blurPlayers
            onClose={() => navigate("/")}
          />
        </>
      )}
    </div>
  );
}
