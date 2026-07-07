import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BACKEND_URL } from "../config";
import { useUser } from "../hooks/userHooks";
import { useToast } from "../hooks/useToast";
import { useHostEligibility } from "../hooks/useHostEligibility";
import { formatDayTime, initials, avatarColor, pictureUrl } from "../lib/games";
import { getCurrentLocation, distanceInKm } from "../lib/location";
import MyGameCard from "../components/games/MyGameCard";
import ResultCard from "../components/games/ResultCard";
import GamesEmptyState from "../components/games/GamesEmptyState";
import HostGameModal from "../components/games/HostGameModal";
import EnterResultsModal from "../components/games/enter-results/EnterResultsModal";
import ReportPlayerModal from "../components/games/ReportPlayerModal";
import ConfirmDialog from "../components/ui/ConfirmDialog";

// --- Small helpers that shape one backend game into what a card needs. ---

// A game counts as "live" once the current time is at or past its start time.
// Anything before that is still "upcoming".
function isLiveNow(iso) {
  const start = new Date(iso);
  const now = new Date();
  // getTime() is ms since 1970, so this is true from scheduledAt onward.
  return now.getTime() >= start.getTime();
}

// ELO range string for Elo games ("950–1250"), or null for Casual games.
function eloRange(game) {
  if (game.gameType === "Elo") {
    return `${game.minElo}–${game.maxElo}`;
  }
  return null;
}

// "Helen V. is bringing the set" — or null if nobody is bringing it.
function bringingText(game) {
  // .find returns the first matching player, or undefined if none match.
  const carrier = game.players.find((player) => player.bringsSet);
  if (!carrier) {
    return null;
  }
  // First name + last-name initial, e.g. "Joshua B.".
  return `${carrier.firstName} ${carrier.lastName[0]}. is bringing the set`;
}

// Add an `isYou` flag to each player so the card can highlight the logged-in
// user. (...player spreads the existing fields, then we add isYou.)
// `userId` is the logged-in user's id (the `/me` object's `id`); it may be
// undefined while the user is still loading, in which case nobody is "you" yet.
function withYouFlag(players, userId) {
  return players.map((player) => ({
    ...player,
    isYou: player.id === userId,
  }));
}

// Shape one player into the small object an Avatar needs, plus a short name.
// Used for the roster row and both teams in every round.
function toAvatar(player) {
  return {
    id: player.id,
    initials: initials(player),
    color: avatarColor(player.id),
    src: pictureUrl(player.id),
    // e.g. "Jonas W." — first name + last initial.
    name: `${player.firstName} ${player.lastName[0]}.`,
  };
}

// Is this player the logged-in user? .some() returns true if ANY team member
// matches, so we use it to find which side the user played on in a round.
function userOnTeam(team, userId) {
  return team.some((player) => player.id === userId);
}

// A game is made of rounds, each with two teams and a score. This maps a
// finished game to everything ResultCard shows. The game-level and per-round ELO
// change aren't in the endpoint yet, so those stay null and the card shows "—".
function toResultProps(game, userId) {
  // "All players who played", deduped by id. A Set remembers ids we've already
  // added; .filter keeps a player only the first time we see their id, so a
  // player listed twice in game.players shows a single avatar.
  const seen = new Set();
  const players = game.players
    .filter((player) => {
      if (seen.has(player.id)) {
        return false;
      }
      seen.add(player.id);
      return true;
    })
    .map(toAvatar);

  // Count the user's wins/losses across rounds, and shape each round for the
  // expanded view. `rounds` may be missing on odd data, so default to [].
  let wins = 0;
  let losses = 0;
  const rounds = (game.rounds || []).map((round) => {
    const onTeamA = userOnTeam(round.teamA, userId);
    const onTeamB = userOnTeam(round.teamB, userId);

    // Put the logged-in user's team on the LEFT so it's always in the same
    // place across rounds. When the user isn't in this round, keep the original
    // order (teamA left, teamB right).
    let leftTeam = round.teamA;
    let rightTeam = round.teamB;
    let leftScore = round.scoreTeamA;
    let rightScore = round.scoreTeamB;
    if (onTeamB) {
      leftTeam = round.teamB;
      rightTeam = round.teamA;
      leftScore = round.scoreTeamB;
      rightScore = round.scoreTeamA;
    }

    // A round whose result the players never agreed on. It has no valid
    // outcome, so we don't color it or count it toward the record.
    const isUnresolved = round.phase === "Unresolved";

    // From the user's perspective: 'win' / 'loss' / null (tie, unresolved, or
    // the user wasn't on either team in this round — e.g. they subbed out). Now
    // that the user's team is on the left, leftScore is "your" score.
    let result = null;
    if ((onTeamA || onTeamB) && !isUnresolved) {
      if (leftScore > rightScore) {
        result = "win";
        wins += 1;
      } else if (leftScore < rightScore) {
        result = "loss";
        losses += 1;
      }
    }

    // Show the logged-in user as the leftmost avatar on their (left) team. A
    // stable sort keeps the other player in place; the user (if in this round)
    // moves to the front.
    const orderedLeftTeam = [...leftTeam].sort((a, b) => {
      if (a.id === userId) return -1; // a is you → a goes first
      if (b.id === userId) return 1; // b is you → b goes first
      return 0; // neither is you → keep their order
    });

    return {
      number: round.roundNumber,
      leftScore,
      rightScore,
      leftTeam: orderedLeftTeam.map(toAvatar),
      rightTeam: rightTeam.map(toAvatar),
      // ?? keeps a real 0 but turns null/undefined into null for the placeholder.
      eloDelta: round.eloChange ?? null,
      result,
      // The round's lifecycle phase, so the card can grey out unresolved rounds.
      phase: round.phase,
    };
  });

  return {
    id: game.id,
    place: game.spot.name,
    datetime: formatDayTime(game.scheduledAt),
    players,
    wins,
    losses,
    eloDelta: game.eloChange ?? null,
    rounds,
    // Casual games don't affect ELO, so the card hides all ELO bits.
    isElo: game.gameType === "Elo",
    // The host never entered results — the card greys itself out.
    noResults: game.status === "NoResultsSubmitted",
  };
}

export default function GamesPage() {
  // The logged-in user from the shared context (null until /me resolves).
  // We only need their id to tell which player in each game is "you".
  const user = useUser();
  const userId = user?.id;

  // The shared toast, used as a fallback when the browser can't open a share sheet.
  const showToast = useToast();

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
  // The past game a "Report a player" click was made from (its shaped
  // ResultCard props, so we already have gameId + players), or null.
  const [reportGame, setReportGame] = useState(null);
  // The upcoming game the user is about to leave, or null when the confirm
  // dialog is closed. We keep the whole game so the dialog can name its spot.
  const [gameToLeave, setGameToLeave] = useState(null);

  // Build the invite text for a game and open the device's share sheet, so the
  // user can send it (WhatsApp, Messages, Mail…). We share plain TEXT (not a
  // link) so the whole message survives — sharing a link makes some apps keep
  // only the URL. *asterisks* make the title bold in WhatsApp; "\n" joins lines.
  async function handleShareGame(game) {
    const shareUrl = `${window.location.origin}/join/${game.id}`;
    const openSlots = 4 - game.players.length; // a full game holds 4 players
    const typeLine =
      game.gameType === "Elo" ? `ELO ${game.minElo}–${game.maxElo}` : "Casual";
    const message = [
      `*OPEN ROUNDNET GAME AT ${game.spot.name.toUpperCase()}*`,
      "",
      `📅 ${formatDayTime(game.scheduledAt)}`,
      `📍 ${game.spot.name}, ${game.spot.address}`,
      `🎾 ${typeLine}`,
      ...game.players.map((player) => `✅ ${player.firstName}`),
      ...Array.from({ length: openSlots }, () => "❓ Open slot"),
      shareUrl,
    ].join("\n");

    // The Web Share API works on localhost (a secure context). If it's missing
    // (some desktop browsers), copy the message so the user can paste it anywhere.
    if (navigator.share) {
      try {
        await navigator.share({ text: message });
      } catch {
        // Share sheet cancelled or failed — nothing to do.
      }
    } else {
      try {
        await navigator.clipboard.writeText(message);
        showToast("Invite copied — paste it anywhere", true);
      } catch {
        showToast("Could not share", false);
      }
    }
  }

  // The user's current position { latitude, longitude }, or null if we don't
  // have it (not asked yet, or the user blocked the prompt). We never store it
  // anywhere — it lives only here for this page view.
  const [userLocation, setUserLocation] = useState(null);

  // Fetch the user's games. Called once on mount and again after the modal
  // closes so the page reflects any status changes (e.g. game finished).
  async function loadGames() {
    try {
      const response = await fetch(`${BACKEND_URL}/games/mine`, {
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
    try {
      const res = await fetch(`${BACKEND_URL}/games/${game.id}/leave`, {
        method: "POST",
        credentials: "include", // session cookie tells the backend who is leaving
      });
      if (!res.ok) throw new Error("Request failed");
      // Reload so the game we just left disappears from the list.
      await loadGames();
    } catch {
      showToast("Could not leave the game. Please try again.", false);
    }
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

  // Return a copy of the games sorted by how close their start time is to right
  // now, closest first. Each section is entirely in the future (Upcoming) or
  // entirely in the past (Live, In review, Past), so this one rule gives the
  // order we want everywhere: soonest-first for upcoming games, most-recent-first
  // for past ones. We read `now` ONCE here — calling new Date() inside the
  // comparator would let "now" drift between its many calls and break the order.
  // [...list] copies so we don't mutate state; Math.abs turns each signed time
  // gap into a distance, and subtracting the two distances orders the closer one
  // first (negative → a is closer → a comes before b).
  function sortByTime(list) {
    const now = new Date();
    return [...list].sort(
      (a, b) =>
        Math.abs(new Date(a.scheduledAt) - now) -
        Math.abs(new Date(b.scheduledAt) - now),
    );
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
  // Games the host submitted results for sit in "InReview" until every round is
  // settled. They get their own section — no longer live or upcoming, but not
  // finished either. Sorted newest game first.
  const reviewGames = games
    .filter((game) => game.status === "InReview")
    .sort((a, b) => new Date(b.scheduledAt) - new Date(a.scheduledAt));
  // Live and upcoming games are sorted nearest-first using the user's location.
  const liveGames = sortByTime(
    openGames.filter((game) => isLiveNow(game.scheduledAt)),
  );
  const upcomingGames = sortByTime(
    openGames.filter((game) => !isLiveNow(game.scheduledAt)),
  );
  // Past games are all before now, so closest-to-now first means most-recent
  // first (the newest finished game at the top).
  const pastGames = sortByTime(
    games.filter(
      (game) =>
        game.status === "Finished" || game.status === "NoResultsSubmitted",
    ),
  );

  // Flags for the empty states below. "Active" = anything live, in review, or
  // upcoming; "any" = that plus past games. When there's nothing active but the
  // user has history, we show a slim prompt above Past games instead.
  const hasActiveGames =
    liveGames.length + reviewGames.length + upcomingGames.length > 0;
  const hasAnyGames = hasActiveGames || pastGames.length > 0;

  return (
    <div className="max-w-content mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Header: title + subtitle on the left, a compact "Host" button on the
          right (same row at every width). The button reads "+ Host" on phones
          and "+ Host a game" from sm up. */}
      <div>
        <div className="flex justify-between items-start gap-3">
          <div>
            <h1 className="text-3xl font-bold">My Games</h1>
            <p className="text-ink-muted mt-1">
              Your upcoming and past roundnet games
            </p>
          </div>
          {/* Button + limit line stacked on the right. items-end right-aligns
              the limit text under the button so it sits on the same row as
              the subtitle. shrink-0 keeps it from being squeezed. */}
          <div className="shrink-0 flex flex-col items-end">
            <button
              onClick={() => setIsModalOpen(true)}
              disabled={!eligibility?.canHost}
              className="bg-green-dark text-white text-sm font-semibold py-2 px-3 sm:px-4 rounded-lg hover:opacity-90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              + Host<span className="hidden sm:inline"> a game</span>
            </button>
            {/* Limit line: shown as visible text (not a hover title) because a
                disabled button never fires hover events, so a tooltip would be
                unreachable. */}
            {/* Host-abuse suspension takes priority and shows regardless of
                isPremium, since it can apply to premium hosts too. */}
            {eligibility?.reason === "hostBanned" && (
              <p className="text-xs text-loss mt-1 text-right">
                Hosting disabled until{" "}
                {new Date(eligibility.hostBannedUntil).toLocaleDateString("en-GB")}{" "}
                — too many of your games ended without submitted results.
              </p>
            )}
            {/* Only free users (isPremium false) see a limit line; premium users
                host unlimited, so nothing shows for them. */}
            {eligibility && eligibility.reason !== "hostBanned" && !eligibility.isPremium && (
              eligibility.canHost ? (
                /* max-w on mobile forces the text to wrap to two rows so it
                   stays narrow and doesn't push the title onto two lines; the
                   cap is removed from sm up, where there's room for one line. */
                <p className="text-xs text-ink-muted mt-1 text-right max-w-28 sm:max-w-none">
                  {eligibility.remaining} of {eligibility.limit} free games left this month
                </p>
              ) : (
                <p className="text-xs text-loss mt-1 text-right">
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
      </div>

      {/* Nothing at all yet — the full two-card empty state. */}
      {!hasAnyGames && (
        <GamesEmptyState
          onHost={() => setIsModalOpen(true)}
          canHost={eligibility?.canHost}
        />
      )}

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
                    ? (() => {
                        const windowOpen = game.rounds?.some(
                          (r) => r.phase === "Review" || r.phase === "Recheck"
                        );
                        if (windowOpen) return "View results";
                        if (game.rounds?.some((r) => r.phase === "Disputed") || game.missingRoundReported) {
                          return "⚠ Action needed";
                        }
                        return "View results";
                      })()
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
                onShare={() => handleShareGame(game)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Nothing coming up but there is history — slim prompt above Past games. */}
      {!hasActiveGames && pastGames.length > 0 && (
        <GamesEmptyState
          compact
          onHost={() => setIsModalOpen(true)}
          canHost={eligibility?.canHost}
        />
      )}

      {/* Past games — 3-column grid of result cards. */}
      {pastGames.length > 0 && (
        <section className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
            Past games
          </p>
          {/* items-start so an expanded card grows taller on its own instead of
              stretching the other two cards in its row (grid defaults to stretch). */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-start">
            {pastGames.map((game) => {
              const resultProps = toResultProps(game, userId);
              return (
                <ResultCard
                  key={game.id}
                  {...resultProps}
                  onReport={() => setReportGame(resultProps)}
                />
              );
            })}
          </div>
        </section>
      )}
      {/* userLocation is the user's position (or null → the map falls back to
          Munich), so the Host map starts where they are. */}
      <HostGameModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreated={() => {
          loadGames();
          refetchEligibility();
        }}
        defaultLocation={userLocation}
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
          missingRoundReported={activeGame.missingRoundReported}
          missingRoundComment={activeGame.missingRoundComment}
        />
      )}

      {/* Report a player from a past game's result card. resultProps.players is
          already shaped as [{ id, name, ... }], which is exactly what the modal
          needs — just drop the logged-in user themselves from the list. */}
      {reportGame && (
        <ReportPlayerModal
          open={true}
          onClose={() => setReportGame(null)}
          gameId={reportGame.id}
          players={reportGame.players.filter((p) => p.id !== userId)}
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
