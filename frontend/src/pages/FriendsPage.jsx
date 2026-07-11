import { useState, useEffect, useCallback } from "react";
import { BACKEND_URL } from "../config";
import { useToast } from "../hooks/useToast";
import { initials, avatarColor, formatDayTime } from "../lib/games";
import FriendsToolbar from "../components/friends/FriendsToolbar";
import FriendRow from "../components/friends/FriendRow";
import FriendRequests from "../components/friends/FriendRequests";
import FindPlayers from "../components/friends/FindPlayers";
import ConfirmDialog from "../components/ui/ConfirmDialog";

// Turn a backend user ({ id, firstName, lastName, elo }) into the display fields
// the friend components expect (a single name, initials, avatar color + photo).
function toCard(user) {
  return {
    id: user.id,
    name: `${user.firstName} ${user.lastName}`,
    initials: initials(user),
    color: avatarColor(String(user.id)),
    src: `${BACKEND_URL}/users/${user.id}/picture`,
    email: user.email,
    elo: user.elo,
    peakElo: user.peakElo,
  };
}

export default function FriendsPage() {
  const showToast = useToast(); // small "X removed from friends" message

  // Server data.
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState({ incoming: [], sent: [] });

  // Toolbar state. sort is sent to the backend (active|elo) or applied here (name).
  const [sort, setSort] = useState("active");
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
      `${BACKEND_URL}/friends?sort=${sortParam}`,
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
            `${BACKEND_URL}/friends/${friend.id}/games`,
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
            results,
            wins: results.filter((r) => r === "W").length,
            losses: results.filter((r) => r === "L").length,
            gamesPlayed: games.gamesPlayed ?? 0,
            // Show a friendly "Today · 17:00" label, or a dash if never played.
            lastGameWhen: games.lastGameWhen
              ? formatDayTime(games.lastGameWhen)
              : "—",
            lastGamePlace: games.lastGamePlace ?? "",
          };
        } catch {
          return {
            ...card,
            results: [],
            wins: 0,
            losses: 0,
            gamesPlayed: 0,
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
    const res = await fetch(`${BACKEND_URL}/friends/requests`, {
      credentials: "include",
    });
    if (!res.ok) throw new Error("Request failed");
    const data = await res.json();
    // Incoming requests show the mutual-friends count the backend computed (the
    // FriendRequests card falls back to "N mutual" when no subtitle is given).
    const shapeIncoming = (entry) => ({
      requestId: entry.requestId,
      ...toCard(entry.user),
      mutual: entry.mutual,
    });
    // Sent requests aren't displayed in the panel (only used to look up the id
    // when cancelling), so a simple ELO subtitle is enough.
    const shapeSent = (entry) => ({
      requestId: entry.requestId,
      ...toCard(entry.user),
      subtitle: `ELO ${entry.user.elo}`,
    });
    setRequests({
      incoming: data.incoming.map(shapeIncoming),
      sent: data.sent.map(shapeSent),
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
    try {
      const res = await fetch(
        `${BACKEND_URL}/friends/requests/${request.requestId}/accept`,
        {
          method: "POST",
          credentials: "include",
        },
      );
      if (!res.ok) throw new Error("Request failed");
      // Refresh both lists: the request leaves, a new friend appears.
      await Promise.all([loadFriends(sort), loadRequests()]);
    } catch {
      showToast("Could not accept the request. Please try again.", false);
    }
  }

  async function declineRequest(request) {
    try {
      const res = await fetch(
        `${BACKEND_URL}/friends/requests/${request.requestId}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );
      if (!res.ok) throw new Error("Request failed");
      await loadRequests();
    } catch {
      showToast("Could not decline the request. Please try again.", false);
    }
  }

  // Actually remove the friend the user confirmed. Removing can't be undone from
  // the UI — the only way back is a fresh friend request — which is why we ask
  // first via the confirm dialog below.
  async function confirmRemoveFriend() {
    const friend = friendToRemove;
    setFriendToRemove(null); // close the dialog right away
    try {
      const res = await fetch(`${BACKEND_URL}/friends/${friend.id}`, {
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
    const res = await fetch(`${BACKEND_URL}/friends/requests`, {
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
    const res = await fetch(`${BACKEND_URL}/friends/requests/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) throw new Error("Request failed");
    await loadRequests();
  }

  // --- Derived (client-side) filtering ---------------------------------------

  // Apply the search box. A friend matches if the term appears in their name or
  // their email. toLowerCase() on both sides makes the match case-insensitive;
  // (f.email ?? "") guards against a friend whose email somehow wasn't sent.
  const visibleFriends = friends.filter((f) => {
    const term = search.toLowerCase();
    return (
      f.name.toLowerCase().includes(term) ||
      (f.email ?? "").toLowerCase().includes(term)
    );
  });

  return (
    <div className="max-w-content mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 sm:gap-6 mb-8">
        <div>
          <h1 className="text-3xl font-bold">Your Friends</h1>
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
            search={search}
            onSearchChange={setSearch}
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
