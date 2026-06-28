import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE_URL } from "../config";
import { useUser } from "../hooks/userHooks";
import { useHostEligibility } from "../hooks/useHostEligibility";
import { formatDayTime, initials, avatarColor } from "../lib/games";
import { getCurrentLocation, distanceInKm } from "../lib/location";
import MyGameCard from "../components/games/MyGameCard";
import ResultCard from "../components/games/ResultCard";
import HostGameModal from "../components/games/HostGameModal";
import EnterResultsModal from "../components/games/enter-results/EnterResultsModal";
import ConfirmDialog from "../components/ui/ConfirmDialog";

// --- Small helpers that shape one backend game into what a card needs. ---

// A game counts as "live" from 30 minutes before its start time onward.
// Anything earlier than that is still "upcoming".
function isLiveNow(iso) {
  const start = new Date(iso);
  const now = new Date();
  // 30 minutes expressed in milliseconds (getTime() is ms since 1970).
  const liveFrom = start.getTime() - 30 * 60 * 1000;
  return now.getTime() >= liveFrom;
}

// ELO range string for Elo games ("950–1250"), or null for Casual games.
function eloRange(game) {
  if (game.gameType === "Elo") {
    return `${game.minElo}–${game.maxElo}`;
  }
  return null;
}

// "Helen is bringing the set" — or null if nobody is bringing it.
function bringingText(game) {
  // .find returns the first matching player, or undefined if none match.
  const carrier = game.players.find((player) => player.bringsSet);
  if (!carrier) {
    return null;
  }
  return `${carrier.firstName} is bringing the set`;
}

// Add an `isYou` flag to each player so the card can highlight the logged-in
// user. (...player spreads the existing fields, then we add isYou.)
// `userId` is the logged-in user's id (the `/me` object's `_id`); it may be
// undefined while the user is still loading, in which case nobody is "you" yet.
function withYouFlag(players, userId) {
  return players.map((player) => ({
    ...player,
    isYou: player.id === userId,
  }));
}

// Map a finished game to ResultCard props. Score / result / ELO change aren't
// in the endpoint yet, so we leave them out and ResultCard shows placeholders.
function toResultProps(game, userId) {
  const opponents = game.players.filter((player) => player.id !== userId);
  return {
    place: game.spot.name,
    datetime: formatDayTime(game.scheduledAt),
    opponents: opponents.map((player) => ({
      initials: initials(player),
      color: avatarColor(player.id),
    })),
    // e.g. "Jonas W., Helen V."
    names: opponents
      .map((player) => `${player.firstName} ${player.lastName[0]}.`)
      .join(", "),
  };
}

export default function GamesPage() {
  // The logged-in user from the shared context (null until /me resolves).
  // We only need their id to tell which player in each game is "you".
  const user = useUser();
  const userId = user?._id;

  // Whether the user can still host this month (free users have a monthly cap).
  // `refetch` is called after a game is created so the remaining count updates.
  const { eligibility, refetch: refetchEligibility } = useHostEligibility();

  // State: the fetched games, a loading flag, and an error message (or null) as well as modal state.
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  // The game whose modal is currently open, or null if no modal is shown.
  const [activeGame, setActiveGame] = useState(null);
  // The upcoming game the user is about to leave, or null when the confirm
  // dialog is closed. We keep the whole game so the dialog can name its spot.
  const [gameToLeave, setGameToLeave] = useState(null);

  // The user's current position { latitude, longitude }, or null if we don't
  // have it (not asked yet, or the user blocked the prompt). We never store it
  // anywhere — it lives only here for this page view.
  const [userLocation, setUserLocation] = useState(null);

  // Fetch the user's games. Called once on mount and again after the modal
  // closes so the page reflects any status changes (e.g. game finished).
  async function loadGames() {
    try {
      const response = await fetch(`${API_BASE_URL}/api/games/mine`, {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Request failed");
      }
      const data = await response.json();
      setGames(data);
    } catch {
      // We don't need the error object itself, just show a friendly message.
      setError("Could not load your games. Is the backend running?");
    } finally {
      // Runs whether the try succeeded or failed: stop showing the loader.
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGames();
  }, []);

  // Leave the game the user confirmed in the dialog. Leaving frees their spot, so
  // we ask first via the ConfirmDialog below — same flow as removing a friend.
  async function confirmLeaveGame() {
    const game = gameToLeave;
    setGameToLeave(null); // close the dialog right away
    await fetch(`${API_BASE_URL}/api/games/${game.id}/leave`, {
      method: "POST",
      credentials: "include", // session cookie tells the backend who is leaving
    });
    // Reload so the game we just left disappears from the list.
    await loadGames();
  }

  // Ask the browser where the user is, once, so we can show how far each game's
  // spot is. If the user blocks the prompt (or the browser can't provide it) we
  // simply skip distances and the page keeps working as before.
  useEffect(() => {
    async function loadLocation() {
      try {
        const location = await getCurrentLocation();
        setUserLocation(location);
      } catch {
        // No location available — leave userLocation as null.
      }
    }
    loadLocation();
  }, []);

  // Distance in km from the user to a game's spot, or null if we don't have the
  // user's location yet or the spot has no coordinates.
  function gameDistance(game) {
    if (!userLocation || !game.spot) {
      return null;
    }
    return distanceInKm(userLocation, game.spot);
  }

  // Return a copy of the games sorted nearest-first. Games we can't measure
  // (no distance) go to the end. We copy with [...list] so we don't mutate the
  // original array, and .sort's callback returns a negative/0/positive number to
  // say whether a comes before, equal to, or after b.
  function sortByDistance(list) {
    return [...list].sort((a, b) => {
      const distA = gameDistance(a);
      const distB = gameDistance(b);
      if (distA === null) return 1; // a has no distance → put it after b
      if (distB === null) return -1; // b has no distance → put it after a
      return distA - distB; // both known → the closer one comes first
    });
  }

  if (loading) {
    return (
      <div className="max-w-content mx-auto px-6 py-16">
        <p className="text-ink-muted">Loading your games…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-content mx-auto px-6 py-16">
        <p className="text-loss">{error}</p>
      </div>
    );
  }

  // Split the games into the groups the page shows.
  // Both "Open" (still accepting players) and "Full" (all slots taken) games
  // can be live or upcoming — include both here.
  const openGames = games.filter(
    (game) => game.status === "Open" || game.status === "Full",
  );
  // Games whose results are submitted (still in their 24 h review window) or
  // were disputed get their own "In review" section — they are no longer live
  // or upcoming, but not finished either. Sorted newest game first.
  const reviewGames = openGames
    .filter((game) => game.resultsPending || game.hasDisputedRounds)
    .sort((a, b) => new Date(b.scheduledAt) - new Date(a.scheduledAt));
  const activeGames = openGames.filter(
    (game) => !game.resultsPending && !game.hasDisputedRounds,
  );
  // Live and upcoming games are sorted nearest-first using the user's location.
  const liveGames = sortByDistance(
    activeGames.filter((game) => isLiveNow(game.scheduledAt)),
  );
  const upcomingGames = sortByDistance(
    activeGames.filter((game) => !isLiveNow(game.scheduledAt)),
  );
  const pastGames = games.filter((game) => game.status === "Finished");

  return (
    <div className="max-w-content mx-auto px-6 py-12">
      {/* Header: title + subtitle on the left, "Host a game" on the right. */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold">My Games</h1>
          <p className="text-ink-muted mt-1">
            Your upcoming and past roundnet games
          </p>
        </div>
        {/* Host button + a limit line right under it. We show the limit as
            visible text (not a hover title) because a disabled button never
            fires hover events, so a tooltip would be unreachable. */}
        <div className="flex flex-col items-end gap-1">
          <button
            onClick={() => setIsModalOpen(true)}
            disabled={!eligibility?.canHost}
            className="bg-green-dark text-white text-sm font-semibold py-2.5 px-4 rounded-lg hover:opacity-90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            + Host a game
          </button>
          {/* Only free users (isPremium false) see a limit line; premium users
              host unlimited, so nothing shows for them. */}
          {eligibility && !eligibility.isPremium && (
            eligibility.canHost ? (
              <p className="text-xs text-ink-muted">
                {eligibility.remaining} of {eligibility.limit} free games left this month
              </p>
            ) : (
              <p className="text-xs text-loss">
                {/* {" "} is a literal space so there's a gap before the link. */}
                You’ve used all {eligibility.limit} free games this month.{" "}
                <Link to="/choose-subscription" className="font-semibold underline">
                  Upgrade to Premium
                </Link>
              </p>
            )
          )}
        </div>
      </div>

      {/* Live game(s) — dark green card(s). Hidden if there are none. */}
      {liveGames.length > 0 && (
        <section className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
            Live game
          </p>
          <div className="flex flex-col gap-5">
            {liveGames.map((game) => (
              <MyGameCard
                key={game.id}
                variant="live"
                title={game.spot.name}
                time={formatDayTime(game.scheduledAt)}
                eloRange={eloRange(game)}
                distanceKm={gameDistance(game)}
                players={withYouFlag(game.players, userId)}
                spot={game.spot}
                bringing={bringingText(game)}
                actionLabel={game.isHost ? "Enter results" : "Review results"}
                onAction={() => setActiveGame(game)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Games in review — results submitted (24 h window) or disputed. White
          cards so they read as "done, awaiting confirmation", not live. */}
      {reviewGames.length > 0 && (
        <section className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
            In review
          </p>
          <div className="flex flex-col gap-5">
            {reviewGames.map((game) => (
              <MyGameCard
                key={game.id}
                variant="upcoming"
                title={game.spot.name}
                time={formatDayTime(game.scheduledAt)}
                eloRange={eloRange(game)}
                distanceKm={gameDistance(game)}
                players={withYouFlag(game.players, userId)}
                spot={game.spot}
                bringing={bringingText(game)}
                actionLabel={
                  game.isHost
                    ? game.hasDisputedRounds
                      ? "⚠ Correct disputed results"
                      : "View results"
                    : game.hasCorrectedRounds
                      ? "Re-review results"
                      : "Review results"
                }
                onAction={() => setActiveGame(game)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Upcoming game(s) — white card(s). */}
      {upcomingGames.length > 0 && (
        <section className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
            Upcoming game
          </p>
          <div className="flex flex-col gap-5">
            {upcomingGames.map((game) => (
              <MyGameCard
                key={game.id}
                variant="upcoming"
                title={game.spot.name}
                time={formatDayTime(game.scheduledAt)}
                eloRange={eloRange(game)}
                distanceKm={gameDistance(game)}
                players={withYouFlag(game.players, userId)}
                spot={game.spot}
                bringing={bringingText(game)}
                actionLabel="Leave game"
                onAction={() => setGameToLeave(game)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Past games — 3-column grid of result cards. */}
      {pastGames.length > 0 && (
        <section className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
            Past games
          </p>
          <div className="grid grid-cols-3 gap-5">
            {pastGames.map((game) => (
              <ResultCard key={game.id} {...toResultProps(game, userId)} />
            ))}
          </div>
        </section>
      )}
      <HostGameModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreated={() => {
          loadGames();
          refetchEligibility();
        }}
      />
      {/* Enter/Confirm results modal — shown when a live game's button is clicked. */}
      {activeGame && (
        <EnterResultsModal
          open={true}
          onClose={() => {
            setActiveGame(null);
            loadGames();
          }}
          isHost={activeGame.isHost}
          players={activeGame.players}
          subtitle={activeGame.spot?.name}
          gameId={activeGame.id}
        />
      )}

      {/* Confirm before leaving an upcoming game. open is true whenever a game
          is staged for leaving; cancelling just clears that state. */}
      <ConfirmDialog
        open={gameToLeave !== null}
        title="Leave this game?"
        message={
          gameToLeave
            ? `You'll give up your spot in the game at ${gameToLeave.spot.name}.`
            : ""
        }
        confirmLabel="Leave game"
        destructive
        onConfirm={confirmLeaveGame}
        onCancel={() => setGameToLeave(null)}
      />
    </div>
  );
}
