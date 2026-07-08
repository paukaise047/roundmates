import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Users } from "lucide-react";
import { BACKEND_URL } from "../config";
import { useToast } from "../hooks/useToast";
import { useUser } from "../hooks/userHooks";
import LeaderboardRow from "../components/leaderboard/LeaderboardRow";
import Podium from "../components/leaderboard/Podium";

// A greyed-out placeholder row shown while the leaderboard loads. animate-pulse
// is a built-in Tailwind class that fades it in and out.
function SkeletonRow() {
  return (
    <div className="bg-card border border-border rounded-card shadow-card px-5 py-4 flex items-center gap-4 sm:gap-6 animate-pulse">
      <div className="w-9 h-9 rounded-full bg-surface" />
      <div className="w-12 h-12 rounded-full bg-surface" />
      <div className="h-4 bg-surface rounded flex-1 max-w-45" />
      <div className="h-8 w-12 bg-surface rounded" />
    </div>
  );
}

// Turn the elo-sorted list into { entry, rank } pairs using "competition"
// ranking: players with the same elo share a rank, and the next distinct elo
// skips ahead (e.g. 1, 2, 2, 4). This is what makes ties show as two "#4"s.
function withRanks(list) {
  const ranked = [];
  list.forEach((entry, index) => {
    const tiedWithAbove = index > 0 && entry.elo === list[index - 1].elo;
    const rank = tiedWithAbove ? ranked[index - 1].rank : index + 1;
    ranked.push({ entry, rank });
  });
  return ranked;
}

export default function Leaderboard() {
  const me = useUser(); // logged-in user (or null while loading); we read me.id
  const isPro = me?.isPremium; // Pro users unlock their out-of-top-20 position
  const showToast = useToast();
  const navigate = useNavigate();

  const [scope, setScope] = useState("global"); // 'global' | 'friends'
  const [leaders, setLeaders] = useState();
  const [meRow, setMeRow] = useState(null); // my own row + global rank (global only)
  const [loading, setLoading] = useState(true);

  // Reload whenever the scope changes. In global scope we also fetch my own
  // rank so we can pin it at the bottom if I'm not in the top 20.
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/leaderboard?scope=${scope}`, {
          credentials: "include",
        });
        if (!res.ok) {
          const body = await res.json();
          showToast(body.message, false);
          return;
        }
        setLeaders(await res.json());

        if (scope === "global") {
          const meRes = await fetch(`${BACKEND_URL}/leaderboard/me`, {
            credentials: "include",
          });
          setMeRow(meRes.ok ? await meRes.json() : null);
        } else {
          // In friends scope I'm always in the list, so no pinned row is needed.
          setMeRow(null);
        }
      } catch {
        showToast("Could not load the leaderboard.", false);
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line
  }, [scope]);

  // Scroll to the logged-in user's row (marked with id="me-row" when isMe).
  const findMe = () => {
    document
      .getElementById("me-row")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // Rank every player (tie-aware), then split off the top 3 for the podium once
  // there are at least three players to show.
  const ranked = leaders ? withRanks(leaders) : [];
  const hasPodium = ranked.length >= 3;
  const podiumItems = hasPodium ? ranked.slice(0, 3) : [];
  const listItems = hasPodium ? ranked.slice(3) : ranked;

  // Am I already shown above? If so, no pinned "Your position" row.
  const meInList = !!(
    me && leaders?.some((entry) => String(entry.id) === String(me.id))
  );
  const showPinned = scope === "global" && meRow && !meInList;

  // The friends-only-me case shows a nudge card instead of rows, so there is no
  // row to scroll to; "Find me" only makes sense when actual rows are rendered.
  const showNudge = scope === "friends" && leaders && leaders.length <= 1;
  const canFindMe =
    !loading && me && leaders && leaders.length > 0 && !showNudge;

  // Pill styles reused from the friends toolbar.
  const activePill = "bg-green-soft text-green-dark border border-green";
  const inactivePill = "border border-border text-ink";
  const pillBase = "text-sm font-medium py-1.5 px-3.5 rounded-full";

  return (
    <div className="max-w-content mx-auto px-6 py-8">
      <h1 className="text-[34px] font-bold tracking-[-0.5px]">Leaderboard</h1>
      <p className="text-ink-muted mt-1">
        See where you rank — globally or against your friends.
      </p>
      {/* Tells players what the per-row "Change" arrow measures, so it isn't
          repeated on every row. rankChange is the places moved since the 1st
          of the current month (see leaderboardController.js). */}
      <p className="text-ink-muted text-sm mt-1">
        <span className="font-medium">Change</span> shows places moved this month.
      </p>

      {/* Scope toggle on the left; "Find me" jumps to your row on the right. */}
      <div className="flex items-center gap-2 mt-6">
        <button
          type="button"
          onClick={() => setScope("global")}
          className={`${pillBase} ${scope === "global" ? activePill : inactivePill}`}
        >
          Global
        </button>
        <button
          type="button"
          onClick={() => setScope("friends")}
          className={`${pillBase} ${scope === "friends" ? activePill : inactivePill}`}
        >
          Friends
        </button>
        {canFindMe && (
          <button
            type="button"
            onClick={findMe}
            className={`${pillBase} ${inactivePill} ml-auto`}
          >
            Find me
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col gap-y-4 mt-6">
          {/* A handful of placeholder rows while we wait for the data. */}
          {Array.from({ length: 6 }).map((_, index) => (
            <SkeletonRow key={index} />
          ))}
        </div>
      ) : showNudge ? (
        // Friends scope with nobody but me: a friendly nudge instead of a lone row.
        <div className="bg-card border border-border rounded-card shadow-card p-8 text-center mt-6">
          <Users size={32} className="mx-auto text-ink-muted" />
          <p className="font-semibold mt-3">No friends to compare yet</p>
          <p className="text-ink-muted text-sm mt-1">
            Add friends to see how you stack up against them.
          </p>
          <Link
            to="/friends"
            className="inline-block mt-4 text-sm font-medium py-1.5 px-3.5 rounded-full bg-green-soft text-green-dark border border-green"
          >
            Find players
          </Link>
        </div>
      ) : leaders && leaders.length > 0 ? (
        <div className="mt-6">
          {hasPodium && (
            <div className="mb-6">
              <Podium items={podiumItems} meId={me?.id} />
            </div>
          )}

          <div className="flex flex-col gap-y-4">
            {listItems.map(({ entry, rank }) => (
              <LeaderboardRow
                key={entry.id}
                entry={entry}
                rank={rank}
                isMe={!!(me && String(entry.id) === String(me.id))}
              />
            ))}

            {/* My own rank, pinned below, when I'm outside the top 20. For free
                users this is blurred behind the same Pro paywall as elsewhere. */}
            {showPinned && (
              <div className="mt-2 pt-4 border-t border-border flex flex-col gap-y-4">
                <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                  Your position
                </p>
                <div className="relative">
                  {/* Blur + block clicks on the row when the user is not Pro. */}
                  <div
                    className={
                      !isPro ? "blur-sm select-none pointer-events-none" : ""
                    }
                  >
                    <LeaderboardRow entry={meRow} rank={meRow.rank} isMe />
                  </div>

                  {/* Go Pro overlay — same unlock flow as the profile stats. */}
                  {!isPro && (
                    <div className="absolute inset-0 flex items-center justify-center px-2">
                      <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border border-border bg-white px-3 py-2 shadow-sm sm:px-4">
                        <span className="text-sm text-ink-muted">
                          Your position is locked
                        </span>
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
              </div>
            )}
          </div>
        </div>
      ) : (
        <p className="text-ink-muted mt-6">No players to show yet.</p>
      )}
    </div>
  );
}
