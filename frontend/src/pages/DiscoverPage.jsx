import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BACKEND_URL } from "../config";
import { useHostEligibility } from "../hooks/useHostEligibility";
import { formatDayTime, initials, avatarColor, pictureUrl } from "../lib/games";
import { getCurrentLocation, distanceInKm } from "../lib/location";
import { reverseGeocode } from "../lib/geocode";
import { takePendingAction } from "../lib/pendingAction";
import FilterBar from "../components/discover/FilterBar";
import GameCard from "../components/landing/GameCard";
import HostGameModal from "../components/games/HostGameModal";
import JoinGameModal from "../components/games/JoinGameModal";

// roundmate game can have max 4 players
const MAX_PLAYERS = 4;

// middle of munich, this is the fallback location from where we show games distances from
const MUNICH = { latitude: 48.137, longitude: 11.575, label: "München" };

// if a user picks a location themselves we save it here in LocalStorage so it
// survives reload. 
const SAVED_LOCATION_KEY = "discoverLocation";

// Read the user's saved location choice from localStorage. 
function readSavedLocation() {
  const raw = localStorage.getItem(SAVED_LOCATION_KEY)
  if (raw === null) return undefined
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

// Shape one backend game into the props the GameCard component expects.
function toCardProps(game) {
  const carrier = game.players.find((player) => player.bringsSet);
  const host = game.players.find((player) => player.isHost);

  return {
    id: game.id,
    title: game.spot.name,
    time: formatDayTime(game.scheduledAt),

    eloRange: game.gameType === "Elo" ? `${game.minElo}–${game.maxElo}` : null,
    total: MAX_PLAYERS,
    players: game.players.map((player) => ({
      id: player.id,
      initials: initials(player),
      color: avatarColor(player.id),
      // Real profile photo; if missing then go for initials
      src: pictureUrl(player.id),
    })),
    bringing: carrier ? `${carrier.firstName} is bringing the set` : null,
    host: host
      ? {
          initials: initials(host),
          name: `${host.firstName} ${host.lastName}`,
          src: pictureUrl(host.id),
        }
      : { initials: "?", name: "Unknown host" },
    // True when the host marked this game as Premium-members-only. The card
    // shows a "Pro only" badge and (for non-Pro users) blocks joining.
    proOnly: game.proOnly,
  };
}

// this is the default filters when opening the discover page. falls back to this when hitting reset
const DEFAULT_FILTERS = {
  distance: 20,
  date: "Any",
  slots: "Any",
  equipment: "Any",
  gameType: "Any",
};

// A "YYYY-MM-DD" calendar-day key for a date, built from the LOCAL parts so two
// dates on the same local day always match (no timezone slip).
function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function DiscoverPage() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  // What a logged-out visitor wanted to do before they signed in: join a
  // specific game, host one, or nothing. We read it once (take = read-and-clear)
  // here with a lazy initializer, so it runs a single time on mount.
  const [pending, setPending] = useState(() => takePendingAction());


  const [isModalOpen, setIsModalOpen] = useState(
    () => pending?.type === "host",
  );
  const [selectedGame, setSelectedGame] = useState(null);

  // State: the fetched open games, a loading flag, and an error message (or null).
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);


  const [location, setLocation] = useState(() => {
    const saved = readSavedLocation()
    return saved === undefined ? MUNICH : saved
  })


  // True once user has made own choice (picked location, or cleared via reset)
  // If it's true the browser location leaves "location" alone.
  const manualRef = useRef(readSavedLocation() !== undefined)

  // A counter we bump to re-run the fetch effect below. Starts at 0; changing it
  // is how the Join modal asks us to reload after a successful join, so the game
  // you joined (now full) drops off the list.
  const [refreshKey, setRefreshKey] = useState(0);

  // Whether the user can still host this month (free users have a monthly cap).
  const { eligibility, refetch: refetchEligibility } = useHostEligibility();

  // Fetch the open games when the page first renders, again each time
  // refreshKey changes, and once more right after we consume a pending "join"
  useEffect(() => {
    async function loadGames() {
      try {
        const response = await fetch(`${BACKEND_URL}/games`, {
          method: "GET",
          credentials: "include",
        });
        if (!response.ok) {
          throw new Error("Request failed");
        }
        const data = await response.json();
        setGames(data);
        // If the visitor came from the Landing page wanting to join a specific
        // game, open that game's Join popup now that we have its full details.
        if (pending?.type === "join") {
          const game = data.find((item) => item.id === pending.gameId);
          if (game) setSelectedGame(game);
          setPending(null);
        }
      } catch {
        setError("Could not load games. Please try again later.");
      } finally {
        setLoading(false);
      }
    }
    loadGames();
  }, [refreshKey, pending]);

  // Ask the browser where the user is, to replace the current location with
  // their real position (and a matching label).
  async function loadBrowserLocation() {
    if (manualRef.current) return
    try {
      const { latitude, longitude } = await getCurrentLocation()
      const place = await reverseGeocode(longitude, latitude)
      if (place && !manualRef.current) {
        setLocation({ latitude, longitude, label: place.name })
      }
    } catch {
      // No location available — keep the current (Munich, saved, or null) location.
    }
  }

  // Try the browser location once when the page first loads.
  useEffect(() => {
    async function tryBrowserLocation() {
      await loadBrowserLocation()
    }
    tryBrowserLocation()
  }, [])

  // Switch to a location the user picked, remember it (so it survives a
  // reload), and mark it manual so the geolocation effect won't override it.

  function handleLocationChange(place) {
    const next = {
      latitude: place.latitude,
      longitude: place.longitude,
      label: place.name,
    };
    setLocation(next);
    manualRef.current = true;
    localStorage.setItem(SAVED_LOCATION_KEY, JSON.stringify(next));
  }

  // Clear the location filter. 
  function handleLocationReset() {
    setLocation(null)
    manualRef.current = true
    localStorage.setItem(SAVED_LOCATION_KEY, JSON.stringify(null))
  }

  // Distance in km from our location to a game's spot, or null when there's no
  // location to measure from, or the spot has no usable coordinates.
  function gameDistance(game) {
    if (
      !location ||
      !game.spot ||
      !Number.isFinite(game.spot.latitude) ||
      !Number.isFinite(game.spot.longitude)
    ) {
      return null
    }
    return distanceInKm(location, game.spot);
  }

  // Return a copy of the games ordered for the feed: games hosted by a Premium
  // ("pro") player come first, then nearest-first within each group. Games we
  // can't measure (no distance) go to the end of their group.
  function sortByDistance(list) {
    return [...list].sort((a, b) => {

      if (a.hostIsPro !== b.hostIsPro) return a.hostIsPro ? -1 : 1;
      const distA = gameDistance(a);
      const distB = gameDistance(b);
      if (distA === null) return 1; 
      if (distB === null) return -1;
      return distA - distB;
    });
  }

  // Update one field of the filters object. We spread the existing fields and
  // then overwrite just [key]
  function handleChange(key, value) {
    setFilters({ ...filters, [key]: value });
  }

  function handleReset() {
    setFilters(DEFAULT_FILTERS);
  }

  // True if a game's date matches the current Date filter (a preset word, "Any",
  // or an exact "YYYY-MM-DD" picked from the date input).
  function matchesDate(game) {
    if (filters.date === "Any") {
      return true;
    }
    const when = new Date(game.scheduledAt);
    const now = new Date();

    if (filters.date === "Today") {
      return localDateKey(when) === localDateKey(now);
    }
    if (filters.date === "Tomorrow") {
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);
      return localDateKey(when) === localDateKey(tomorrow);
    }
    if (filters.date === "This week") {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now);
      end.setDate(now.getDate() + 7);
      end.setHours(23, 59, 59, 999);
      return when >= start && when <= end;
    }
    return localDateKey(when) === filters.date;
  }

  // True if a game passes every active filter. Each block returns false as soon
  // as the game fails one filter; if it survives them all, it matches.
  function matchesFilters(game) {
    const openSlots = MAX_PLAYERS - game.players.length;

    // Distance: applies whenever we have a location to measure from (Munich by
    // default). Games whose spot has no coordinates, or where the location
    // filter was cleared (distance null either way), are kept.
    const distance = gameDistance(game)
    if (distance !== null && distance > filters.distance) {
      return false;
    }

    if (!matchesDate(game)) {
      return false;
    }

    // Open Slots: a number means "at least that many"; "Any" skips the check.
    if (filters.slots !== "Any" && openSlots < Number(filters.slots)) {
      return false;
    }

    // Equipment: "Set confirmed" needs a player who is bringing the set.
    if (
      filters.equipment === "Set confirmed" &&
      !game.players.some((p) => p.bringsSet)
    ) {
      return false;
    }

    // Game Type
    if (
      filters.gameType !== "Any" &&
      game.gameType.toLowerCase() !== filters.gameType.toLowerCase()
    ) {
      return false;
    }

    return true;
  }

  // The games actually shown: still has an open slot to join AND passes the
  // filters.
  const visibleGames = games.filter(
    (game) => game.players.length < MAX_PLAYERS && matchesFilters(game),
  );

  // True when at least one filter is set to something other than its default —
  // used to decide whether to show the "Reset all" link.
  const filtersModified = Object.keys(DEFAULT_FILTERS).some(
    (key) => filters[key] !== DEFAULT_FILTERS[key],
  );

  // How many filters are set away from their default — shown as a badge on the
  // mobile "Filters" button so the user can see filters are active while the
  // popup is closed.
  const activeFilterCount = Object.keys(DEFAULT_FILTERS).filter(
    (key) => filters[key] !== DEFAULT_FILTERS[key],
  ).length;

  return (
    <div className="max-w-content mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Header: title + result count on the left, a compact "Host" button on
          the right (same row at every width). The button reads "+ Host" on
          phones and "+ Host a game" from sm up. */}
      <div>
        <div className="flex justify-between items-start gap-3">
          <div>
            <h1 className="text-3xl font-bold">Open games</h1>
            <p className="text-ink-muted mt-1">
              {visibleGames.length} games found near you
            </p>
          </div>
          {/* Button + limit line stacked on the right. items-end right-aligns
              the limit text under the button so it sits on the same row as
              "games found near you". shrink-0 keeps it from being squeezed. */}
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
                - too many of your games ended without submitted results.
              </p>
            )}
            {/* Only free users (isPremium false) see a limit line; premium users
                host unlimited, so nothing shows for them. */}
            {eligibility &&
              eligibility.reason !== "hostBanned" &&
              !eligibility.isPremium &&
              (eligibility.canHost ? (
                /* max-w on mobile forces the text to wrap to two rows so it
                   stays narrow and doesn't push the title onto two lines; the
                   cap is removed from sm up, where there's room for one line. */
                <p className="text-xs text-ink-muted mt-1 text-right max-w-28 sm:max-w-none">
                  {eligibility.remaining} of {eligibility.limit} free games left
                  this month
                </p>
              ) : (
                <p className="text-xs text-loss mt-1 text-right">
                  {/* {" "} is a literal space so there's a gap before the link. */}
                  You’ve used all {eligibility.limit} free games this month.{" "}
                  <Link to="/choose-subscription" className="font-semibold underline">
                    Upgrade to Pro
                  </Link>
                </p>
              ))}
          </div>
        </div>
      </div>

      {/* The same "Host a game" popup the Games page uses. We pass the page's
          resolved location so the map starts where the user is (or Munich). */}
      <HostGameModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreated={refetchEligibility}
        defaultLocation={location}
      />

      {/* The "Join this game" popup. blurPlayers is left off (defaults to false)
          because Discover is for logged-in users, so we show real photos here.
          onJoined refetches the list so the game you joined drops off. */}
      <JoinGameModal
        open={selectedGame !== null}
        game={selectedGame}
        onClose={() => setSelectedGame(null)}
        onJoined={() => setRefreshKey((key) => key + 1)}
      />

      {/* The horizontal filter bar: one pill per filter, each opening a dropdown. */}
      <FilterBar
        filters={filters}
        onChange={handleChange}
        onReset={handleReset}
        showReset={filtersModified}
        location={location}
        onLocationChange={handleLocationChange}
        onLocationReset={handleLocationReset}
        resultCount={visibleGames.length}
        activeCount={activeFilterCount}
      />

      {/* While loading, on error, then either the games grid or empty state. */}
      {loading ? (
        <p className="text-ink-muted mt-10">Loading games…</p>
      ) : error ? (
        <p className="text-loss mt-10">{error}</p>
      ) : visibleGames.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-8">
          {sortByDistance(visibleGames).map((game) => {
            const cardProps = toCardProps(game);
            return (
              <GameCard
                key={cardProps.id}
                {...cardProps}
                distanceKm={gameDistance(game)}
                onJoin={() => setSelectedGame(game)}
              />
            );
          })}
        </div>
      ) : (
        <p className="text-ink-muted mt-10">
          No open games match these filters yet.
        </p>
      )}
    </div>
  );
}
