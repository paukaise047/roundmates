import { useState, useEffect, useCallback } from "react";
import { API_BASE_URL } from "../config";
import { useUser } from "../hooks/userHooks";
import { useToast } from "../hooks/useToast";
import { initials, avatarColor, formatDayTime } from "../lib/games";
import FriendsToolbar from "../components/friends/FriendsToolbar";
import FriendRow from "../components/friends/FriendRow";
import FriendRequests from "../components/friends/FriendRequests";
import FindPlayers from "../components/friends/FindPlayers";
import ConfirmDialog from "../components/ui/ConfirmDialog";

// How close two ELOs must be to count as "Same ELO" (used by the filter pill).
const SAME_ELO_RANGE = 100;

// Turn a backend user ({ id, firstName, lastName, elo }) into the display fields
// the friend components expect (a single name, initials, avatar color + photo).
function toCard(user) {
  return {
    id: user.id,
    name: `${user.firstName} ${user.lastName}`,
    initials: initials(user),
    color: avatarColor(String(user.id)),
    src: `${API_BASE_URL}/api/users/${user.id}/picture`,
    elo: user.elo,
  };
}

export default function FriendsPage() {
  const me = useUser(); // logged-in user (or null while loading); we read me.elo
  const showToast = useToast(); // small "X removed from friends" message

  // Server data.
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState({ incoming: [], sent: [] });

  // Toolbar state. sort is sent to the backend (active|elo) or applied here (name).
  const [sort, setSort] = useState("active");
  const [filter, setFilter] = useState("all"); // 'all' | 'sameElo'
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // The friend the user is about to remove, or null when the confirm dialog is
  // closed. We keep the whole friend object so the dialog can show their name.
  const [friendToRemove, setFriendToRemove] = useState(null);

  // Load the friends list, then each friend's recent games to fill their row.
  // The list endpoint stays lightweight; the per-friend games come from a
  // separate endpoint, so we fetch them in parallel with Promise.all.
  const loadFriends = useCallback(async (sortValue) => {
    // The backend only sorts by active|elo; "name" is sorted on the client.
    const sortParam = sortValue === "name" ? "active" : sortValue;
    const listRes = await fetch(
      `${API_BASE_URL}/api/friends?sort=${sortParam}`,
      {
        credentials: "include",
      },
    );
    if (!listRes.ok) throw new Error("Request failed");
    const list = await listRes.json();

    const withGames = await Promise.all(
      list.map(async (friend) => {
        const card = toCard(friend);
        try {
          const gamesRes = await fetch(
            `${API_BASE_URL}/api/friends/${friend.id}/games`,
            {
              credentials: "include",
            },
          );
          const games = gamesRes.ok ? await gamesRes.json() : {};
          // The backend sends a results array like ['W','L','W'] but no win/loss
          // counts, so we derive them here. filter() keeps only the matching
          // entries and .length counts them.
          const results = games.results ?? [];
          return {
            ...card,
            eloDelta: friend.eloDelta,
            results,
            wins: results.filter((r) => r === "W").length,
            losses: results.filter((r) => r === "L").length,
            gamesTogether: games.gamesTogether ?? 0,
            winRate: games.winRate ?? 0,
            // Show a friendly "Today · 17:00" label, or a dash if never played.
            lastGameWhen: games.lastGameWhen
              ? formatDayTime(games.lastGameWhen)
              : "—",
            lastGamePlace: games.lastGamePlace ?? "",
          };
        } catch {
          return {
            ...card,
            eloDelta: friend.eloDelta,
            results: [],
            wins: 0,
            losses: 0,
            gamesTogether: 0,
            winRate: 0,
            lastGameWhen: "—",
            lastGamePlace: "",
          };
        }
      }),
    );

    // Client-side name sort when the dropdown is on "Name".
    if (sortValue === "name") {
      withGames.sort((a, b) => a.name.localeCompare(b.name));
    }
    setFriends(withGames);
  }, []);

  // Load incoming + sent friend requests, shaped for the FriendRequests card.
  const loadRequests = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/api/friends/requests`, {
      credentials: "include",
    });
    if (!res.ok) throw new Error("Request failed");
    const data = await res.json();
    const shape = (entry) => ({
      requestId: entry.requestId,
      ...toCard(entry.user),
      subtitle: `ELO ${entry.user.elo}`,
    });
    setRequests({
      incoming: data.incoming.map(shape),
      sent: data.sent.map(shape),
    });
  }, []);

  // Initial load + reload whenever the sort changes (sort is server-driven).
  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        await Promise.all([loadFriends(sort), loadRequests()]);
      } catch {
        setError("Could not load friends. Is the backend running?");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [sort, loadFriends, loadRequests]);

  // --- Actions --------------------------------------------------------------

  async function acceptRequest(request) {
    await fetch(
      `${API_BASE_URL}/api/friends/requests/${request.requestId}/accept`,
      {
        method: "POST",
        credentials: "include",
      },
    );
    // Refresh both lists: the request leaves, a new friend appears.
    await Promise.all([loadFriends(sort), loadRequests()]);
  }

  async function declineRequest(request) {
    await fetch(`${API_BASE_URL}/api/friends/requests/${request.requestId}`, {
      method: "DELETE",
      credentials: "include",
    });
    await loadRequests();
  }

  // Actually remove the friend the user confirmed. Removing can't be undone from
  // the UI — the only way back is a fresh friend request — which is why we ask
  // first via the confirm dialog below.
  async function confirmRemoveFriend() {
    const friend = friendToRemove;
    setFriendToRemove(null); // close the dialog right away
    try {
      const res = await fetch(`${API_BASE_URL}/api/friends/${friend.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Request failed");
      // Reload the list so the removed friend disappears and the count updates.
      await loadFriends(sort);
      showToast(`${friend.name} removed from friends`, 'neutral');
    } catch {
      showToast("Could not remove friend. Please try again.", false);
    }
  }

  // Send a friend request (from the Find players / recent opponents list).
  // Returns the new request's id so the list can cancel it later, and throws on
  // failure so the list can undo its optimistic "Sent" state.
  async function addFriend(userId) {
    const res = await fetch(`${API_BASE_URL}/api/friends/requests`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (!res.ok) throw new Error("Request failed");
    const data = await res.json(); // { requestId, status }
    await loadRequests();
    return data.requestId;
  }

  // Revoke a request we sent. The list passes the request id when it has it (just
  // sent); otherwise we look it up in our sent list by the target user's id (for
  // requests sent in an earlier session). Throws on failure so the list can undo.
  async function cancelRequest(userId, requestId) {
    const id =
      requestId ?? requests.sent.find((r) => r.id === userId)?.requestId;
    if (!id) return;
    const res = await fetch(`${API_BASE_URL}/api/friends/requests/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) throw new Error("Request failed");
    await loadRequests();
  }

  // --- Derived (client-side) filtering + counts -----------------------------

  const myElo = me?.elo ?? 0;
  const sameEloCount = friends.filter(
    (f) => Math.abs(f.elo - myElo) <= SAME_ELO_RANGE,
  ).length;

  // Apply the search box (by name) and the All / Same ELO pill.
  const visibleFriends = friends
    .filter((f) => f.name.toLowerCase().includes(search.toLowerCase()))
    .filter((f) =>
      filter === "sameElo" ? Math.abs(f.elo - myElo) <= SAME_ELO_RANGE : true,
    );

  return (
    <div className="max-w-content mx-auto px-6 py-8">
      <header className="flex items-start justify-between gap-6 mb-8">
        <div>
          <h1 className="text-[34px] font-bold tracking-[-0.5px]">
            Your Friends
          </h1>
          <p className="text-ink-muted mt-1">
            See who's playing, who's free, and pull together your next round.
          </p>
        </div>
        <div className="flex gap-8 shrink-0 pt-2">
          <div>
            <p className="text-2xl font-bold">{friends.length}</p>
            <p className="text-sm text-ink-muted">Friends</p>
          </div>
          <div>
            <p className="text-2xl font-bold">{requests.incoming.length}</p>
            <p className="text-sm text-ink-muted">Open requests</p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="flex flex-col gap-4">
          <FriendsToolbar
            friendsCount={friends.length}
            sameEloCount={sameEloCount}
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            onFilterChange={setFilter}
            sort={sort}
            onSortChange={setSort}
          />

          {loading ? (
            <p className="text-ink-muted mt-6">Loading friends…</p>
          ) : error ? (
            <p className="text-loss mt-6">{error}</p>
          ) : visibleFriends.length > 0 ? (
            visibleFriends.map((friend) => (
              <FriendRow
                key={friend.id}
                friend={friend}
                onRemove={setFriendToRemove}
              />
            ))
          ) : (
            <p className="text-ink-muted mt-6">No friends to show yet.</p>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          <FriendRequests
            requests={requests.incoming}
            onAccept={acceptRequest}
            onDecline={declineRequest}
          />
          <FindPlayers onAdd={addFriend} onCancel={cancelRequest} />
        </aside>
      </div>

      {/* Confirm before removing a friend. open is true whenever a friend is
          staged for removal; cancelling just clears that state. */}
      <ConfirmDialog
        open={friendToRemove !== null}
        title="Remove friend?"
        message={
          friendToRemove
            ? `${friendToRemove.name} will be removed from your friends.`
            : ""
        }
        confirmLabel="Remove"
        destructive
        onConfirm={confirmRemoveFriend}
        onCancel={() => setFriendToRemove(null)}
      />
    </div>
  );
}
