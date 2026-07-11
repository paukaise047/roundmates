import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BACKEND_URL } from "../config";
import StatCard from "../components/profile/StatCard";
import Avatar from "../components/ui/Avatar";
import EloInfoModal from "../components/profile/EloInfoModal";
import RecentGameRow from "../components/profile/RecentGameRow";
import { useUser, useRefreshUser } from "../hooks/userHooks";

export default function ProfilePage() {
  // The logged-in user's master data comes from the shared UserContext.
  const user = useUser();
  // Lets us re-fetch that master data (incl. the ELO) after loading the games below.
  const refreshUser = useRefreshUser();
  const isPro = user?.isPremium;
  
  const navigate = useNavigate();

  // Normal stats, from /api/users/me/stats. 
  const [gamesPlayed, setGamesPlayed] = useState(null);
  const [mostGamesInOneDay, setMostGamesInOneDay] = useState(null);

  // Premium-only stats, from /api/users/me/premium-stats. 
  const [eloThisMonth, setEloThisMonth] = useState(null);
  const [globalRankPercent, setGlobalRankPercent] = useState(null);
  const [winRate, setWinRate] = useState(null);
  const [winStreak, setWinStreak] = useState(null);

  // The user's games, from /api/games/mine. Starts as an empty list so we can map over it before the request comes back.
  const [recentGames, setRecentGames] = useState([]);
  // True while that request is in flight. Without this, an empty list looks
  // the same as "still loading", so "No games yet." 
  const [loadingGames, setLoadingGames] = useState(true);
  // Whether the "How ELO Works" modal is open.
  const [showEloInfo, setShowEloInfo] = useState(false);

  // Load the stats once when the page first renders. 
  useEffect(() => {
    async function loadStats() {
      try {
        const response = await fetch(`${BACKEND_URL}/users/me/stats`, {
          credentials: "include",
        });
        if (!response.ok) {
          throw new Error("Request failed");
        }
        const data = await response.json();
        setGamesPlayed(data.gamesPlayed);
        setMostGamesInOneDay(data.mostGamesInOneDay);
      } catch {
        // Leave gamesPlayed as null; we show "—" below in that case.
      }
    }
    loadStats();
  }, []);

  // Load premium-only stats (e.g. global rank). For now we always load them
  // so every stat shows up. Later we'll only call this when the user is premium.
  useEffect(() => {
    async function loadPremiumStats() {
      try {
        const response = await fetch(`${BACKEND_URL}/users/me/premium-stats`, {
          credentials: "include",
        });
        if (!response.ok) {
          throw new Error("Request failed");
        }
        const data = await response.json();
        setGlobalRankPercent(data.globalRankPercent);
        setWinRate(data.winRate);
        setWinStreak(data.winStreak);
        setEloThisMonth(data.eloThisMonth);
      } catch {
        // Leave globalRankPercent as null; we show "—" below in that case.
      }
    }
    loadPremiumStats();
  }, []);

  // Load the user's games once when the page first renders, newest first.
  useEffect(() => {
    async function loadGames() {
      try {
        const response = await fetch(`${BACKEND_URL}/games/mine`, {
          credentials: "include",
        });
        if (!response.ok) {
          throw new Error("Request failed");
        }
        const data = await response.json();
        // Sort by date, newest first, then keep only Finished games
        // (disputed games that closed are also Finished), then take top 5.
        const newestFirst = data
          .filter((game) => game.status === "Finished")
          .sort((a, b) => new Date(b.scheduledAt) - new Date(a.scheduledAt));
        setRecentGames(newestFirst.slice(0, 5));
        // Loading /games/mine above makes the backend finish any game whose
        // review window has passed and apply its new ELO to our user document.
        // So only now re-fetch that user document, to show the fresh ELO here.
        refreshUser();
      } catch {
        // Leave recentGames as an empty list; we show a message below.
      } finally {
        setLoadingGames(false);
      }
    }
    loadGames();
    // refreshUser is stable (useCallback in UserProvider), so this still runs once on mount.
  }, [refreshUser]);

  return (
    <main className="min-h-screen">
      <div className="h-24 bg-green-dark sm:h-32" />

      <div className="max-w-content mx-auto px-6">
        <div className="-mt-10 mb-4 sm:-mt-12">
          <Avatar
            initials={user ? `${user.firstName[0]}${user.lastName[0]}` : ""}
            src={user ? `${BACKEND_URL}/users/${user.id}/picture` : undefined}
            size={84}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-ink sm:text-xl">
              {user ? `${user.firstName} ${user.lastName}` : "…"}
            </h1>
            {isPro && (
              <span className="rounded-full bg-yellow px-1.5 py-1 text-xs font-semibold text-gold">
                ★ Pro
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {user
              ? `Member since ${new Date(user.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })}`
              : "…"}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
          <StatCard
            value={user?.elo ?? "—"}
            label="ELO rating"
            info="How does ELO work?"
            onInfoClick={() => setShowEloInfo(true)}
          />
          <StatCard value={user?.peakElo ?? "—"} label="Peak ELO" />
          <StatCard value={gamesPlayed ?? "—"} label="Games played" />
          <StatCard
            value={mostGamesInOneDay ?? "—"}
            label="Most games in one day"
          />
        </div>

        <div className="relative mt-3">
          {/* Pro stat cards — blurred with lock overlay when user is not Pro */}
          <div
            className={`grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4 ${!isPro ? "blur-sm select-none pointer-events-none" : ""}`}
          >
            <StatCard
              value={
                eloThisMonth != null
                  ? `${eloThisMonth >= 0 ? "+" : ""}${eloThisMonth}`
                  : "—"
              }
              label="ELO this month"
              isPro={isPro}
            />
            <StatCard
              value={
                globalRankPercent != null ? `Top ${globalRankPercent}%` : "—"
              }
              label="Global Rank"
              isPro={isPro}
            />
            <StatCard
              value={winRate != null ? `${winRate}%` : "—"}
              label="Win rate"
              info="Counts only confirmed rounds from ELO games."
              isPro={isPro}
            />
            <StatCard
              value={winStreak ?? "—"}
              label="Win streak"
              info="Counts only confirmed rounds from ELO games."
              isPro={isPro}
            />
          </div>

          {/* Overlay badge — only shown when user is not Pro */}
          {!isPro && (
            <div className="absolute inset-0 flex items-center justify-center px-2 py-4">
              <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border border-border bg-white px-3 py-2 shadow-sm sm:px-4">
                <span className="text-sm text-ink-muted">Pro stats locked</span>
                <button
                  onClick={() => navigate("/choose-subscription")}
                  className="flex items-center gap-1 rounded-full border border-amber-200 bg-yellow px-3 py-1 text-sm font-semibold text-gold hover:bg-amber-100 cursor-pointer"
                >
                  ★ Go Pro
                </button>
              </div>
            </div>
          )}
        </div>

        <h2 className="mt-8 mb-3 text-lg font-semibold sm:mt-10 sm:mb-4">
          Recent Finished Games
        </h2>

        <div className="mb-16 flex w-full max-w-3xl flex-col gap-3">
          {loadingGames ? (
            <p className="text-sm text-ink-muted">Loading recent games…</p>
          ) : recentGames.length === 0 ? (
            <p className="text-sm text-ink-muted">No games yet.</p>
          ) : (
            recentGames.map((game) => {
              // Build the date label like "Sat 10 May · 17:00".
              const playedAt = new Date(game.scheduledAt);
              const weekday = playedAt.toLocaleDateString("en-US", {
                weekday: "short",
              });
              const dayMonth = playedAt.toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
              });
              const time = playedAt.toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
              });
              return (
                <RecentGameRow
                  key={game.id}
                  spot={game.spot?.name ?? "Unknown spot"}
                  time={`${weekday} ${dayMonth} · ${time}`}
                  eloChange={game.eloChange}
                />
              );
            })
          )}
        </div>
      </div>

      <EloInfoModal open={showEloInfo} onClose={() => setShowEloInfo(false)} />
    </main>
  );
}
