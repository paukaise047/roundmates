import { Link } from "react-router-dom";
import { Search, Plus } from "lucide-react";

// Shown on the My Games page when there is nothing to list. Two ways forward:
// find a game (go to Discover) or host one (open the host modal on the page).
//   onHost  — called when the user picks "Host a game" (opens the modal)
//   canHost — false when a free user has hit their monthly limit; disables hosting
//   compact — true renders a slim one-row prompt (used above Past games when the
//             user only has finished games); false renders the full two-card state
export default function GamesEmptyState({ onHost, canHost, compact = false }) {
  // Slim version: a single bordered row with the two actions on the right.
  if (compact) {
    return (
      <div className="mt-10 flex flex-col gap-3 rounded-xl border border-border bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-ink">Nothing coming up</p>
          <p className="text-sm text-ink-muted">
            Find a game near you or host your own.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/discover"
            className="rounded-lg bg-green-soft py-2.5 px-4 text-sm font-semibold text-green-dark hover:opacity-90"
          >
            Discover games →
          </Link>
          <button
            type="button"
            onClick={onHost}
            disabled={!canHost}
            className="rounded-lg bg-green-dark py-2.5 px-4 text-sm font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            + Host a game
          </button>
        </div>
      </div>
    );
  }

  // Full version: a short intro above two large, clickable choice cards. Each
  // card is a real <Link>/<button>, so the whole card is the click target.
  return (
    <div className="mt-10">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-green-dark">No games yet</h2>
        <p className="text-ink-muted mt-1">
          Jump into a game near you or start your own.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* Find a game → Discover. */}
        <Link
          to="/discover"
          className="flex flex-col rounded-2xl border border-border bg-card bg-grid p-7 shadow-card transition-colors hover:border-green"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-green-soft text-green-dark">
            <Search size={22} />
          </span>
          <h3 className="mt-4 text-lg font-bold">Find a game</h3>
          <p className="mt-1 text-sm text-ink-muted">
            Browse open roundnet games near you and join one.
          </p>
          <span className="mt-4 text-sm font-semibold text-green-dark">
            Discover games →
          </span>
        </Link>

        {/* Host a game → opens the host modal. text-left because a <button>
            centers its content by default. Dims when the user can't host. */}
        <button
          type="button"
          onClick={onHost}
          disabled={!canHost}
          className="flex flex-col text-left rounded-2xl border border-border bg-card bg-grid p-7 shadow-card transition-colors hover:border-green cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-border"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-green-soft text-green-dark">
            <Plus size={22} />
          </span>
          <h3 className="mt-4 text-lg font-bold">Host a game</h3>
          <p className="mt-1 text-sm text-ink-muted">
            Pick a spot and time, then invite players to join.
          </p>
          <span className="mt-4 text-sm font-semibold text-green-dark">
            Host a game →
          </span>
        </button>
      </div>
    </div>
  );
}
