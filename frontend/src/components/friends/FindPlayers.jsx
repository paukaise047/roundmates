import { useState, useEffect } from 'react'
import { Search, UserPlus, UserCheck, Clock, Check } from 'lucide-react'
import { BACKEND_URL } from '../../config'
import { initials, avatarColor, formatDayTime } from '../../lib/games'
import Avatar from '../ui/Avatar'
import ConfirmDialog from '../ui/ConfirmDialog'
import { useToast } from '../../hooks/useToast'

// Fetch helpers live at module scope (outside the component) so they are stable
// — they take everything they need as arguments and never touch React state, so
// the effects below can call them without listing them as dependencies.

// Players from my recent games I am not yet connected to. Returns [] on any error.
async function fetchRecentlyPlayedWith() {
  try {
    const res = await fetch(`${BACKEND_URL}/friends/recently-played-with`, {
      credentials: 'include',
    })
    if (!res.ok) throw new Error('Request failed')
    return await res.json()
  } catch {
    return []
  }
}

// Players matching a name search. Returns [] on any error.
async function fetchSearch(term) {
  try {
    const res = await fetch(
      `${BACKEND_URL}/users/search?q=${encodeURIComponent(term)}`,
      { credentials: 'include' }
    )
    if (!res.ok) throw new Error('Request failed')
    return await res.json()
  } catch {
    return []
  }
}

// Sidebar card for finding new players. It manages its own search box and the
// "recently played with" list. When the search box is empty we show players from
// recent games; once you type, we show search matches. `onAdd(userId)` is called
// when Add is pressed; the parent sends the request and we reload our lists.
export default function FindPlayers({ onAdd, onCancel }) {
  const showToast = useToast() // pops the small "Friend request sent" message

  const [query, setQuery] = useState('')
  const [recentPlayers, setRecentPlayers] = useState([])
  const [results, setResults] = useState([])

  // Local, instant button state so the UI updates the moment you click, without
  // waiting for the server. `overrides` maps a userId to the relationship we want
  // to show right now ('pending_sent' after Add, 'none' after Undo). `sentIds`
  // remembers the request id we got back, so Undo knows which request to cancel.
  const [overrides, setOverrides] = useState({})
  const [sentIds, setSentIds] = useState({})

  // The user whose sent request we're about to revoke, or null when the confirm
  // dialog is closed. Clicking "Sent" sets this; the dialog reads it.
  const [revokeUserId, setRevokeUserId] = useState(null)

  // The relationship to show for a player: our optimistic override wins, then the
  // value the search sent us, then 'none' (recently-played-with have no relationship).
  const relationshipOf = (player) =>
    overrides[player.id] ?? player.relationship ?? 'none'

  // Load the recently-played-with list once. The `active` flag stops us setting
  // state if the component unmounts before the fetch finishes.
  useEffect(() => {
    let active = true
    async function load() {
      const data = await fetchRecentlyPlayedWith()
      if (active) setRecentPlayers(data)
    }
    load()
    return () => {
      active = false
    }
  }, [])

  // Re-run the search whenever the query changes. We skip fetching while it is
  // empty (the recently-played-with list is shown instead), so there is no state
  // update on that path. The `active` flag also drops out-of-order responses.
  //
  // Debounce: instead of firing a request on every keystroke, we wait 300 ms
  // after the last change before searching. setTimeout schedules the fetch;
  // clearTimeout in the cleanup cancels it if the user types again before the
  // 300 ms are up, so typing "Helen" sends one request, not five.
  useEffect(() => {
    const term = query.trim()
    if (term === '') return
    let active = true
    const timer = setTimeout(async () => {
      const data = await fetchSearch(term)
      if (active) setResults(data)
    }, 300)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [query])

  // Send a request. Flip the button to "Sent" immediately, then let the network
  // call finish in the background; if it fails, flip back so we never show "Sent"
  // for a request that did not go through.
  async function handleAdd(userId) {
    setOverrides((o) => ({ ...o, [userId]: 'pending_sent' }))
    try {
      const requestId = await onAdd(userId)
      setSentIds((s) => ({ ...s, [userId]: requestId }))
      showToast('Friend request sent', 'neutral')
    } catch {
      setOverrides((o) => ({ ...o, [userId]: 'none' }))
      showToast('Could not send friend request. Please try again.', false)
    }
  }

  // Revoke a request we sent. Same idea: flip back to "Add" right away, then ask
  // the server to delete it. We pass the remembered request id when we have it
  // (just sent); otherwise the parent looks it up by user id (sent earlier).
  async function handleCancel(userId) {
    setOverrides((o) => ({ ...o, [userId]: 'none' }))
    try {
      await onCancel(userId, sentIds[userId])
      showToast('Friend request revoked', 'neutral')
    } catch {
      setOverrides((o) => ({ ...o, [userId]: 'pending_sent' }))
      showToast('Could not revoke friend request. Please try again.', false)
    }
  }

  // The action button. Its icon and label depend on the relationship:
  // - none: "Add" (sends a request)
  // - pending_sent: "Sent", clickable to revoke (opens a confirm dialog)
  // - friends / pending_received: a plain, non-clickable status
  function addButton(relationship, userId) {
    // Shared sizing; min-w keeps the width steady across the different labels.
    const base =
      'shrink-0 inline-flex items-center justify-center gap-1.5 text-sm font-semibold rounded-lg py-2 px-3 min-w-[88px]'

    if (relationship === 'friends' || relationship === 'pending_received') {
      const label = relationship === 'friends' ? 'Friends' : 'Pending'
      const Icon = relationship === 'friends' ? UserCheck : Clock
      return (
        <button type="button" disabled className={`${base} bg-border text-ink-muted cursor-default`}>
          <Icon size={16} /> {label}
        </button>
      )
    }

    if (relationship === 'pending_sent') {
      // Clicking opens the confirm dialog rather than revoking straight away, so
      // an accidental click (the cursor is still here right after "Add") is safe.
      return (
        <button
          type="button"
          onClick={() => setRevokeUserId(userId)}
          title="Revoke friend request"
          className={`${base} bg-green-soft text-green-dark hover:bg-green hover:text-white cursor-pointer`}
        >
          <Check size={16} /> Sent
        </button>
      )
    }

    // relationship === 'none'
    return (
      <button
        type="button"
        onClick={() => handleAdd(userId)}
        className={`${base} bg-green-dark text-white hover:bg-green`}
      >
        <UserPlus size={16} /> Add
      </button>
    )
  }

  // Whether we are showing search results or the recently-played-with list.
  const searching = query.trim() !== ''

  return (
    <>
    <article className="bg-card border border-border rounded-card shadow-card overflow-hidden">
      <div className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Search size={18} className="text-green-dark" />
          <h3 className="font-semibold">Find players</h3>
        </div>

        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or email"
            className="w-full border border-green rounded-lg py-2.5 pl-9 pr-4 text-sm placeholder:text-ink-muted"
          />
        </div>
      </div>

      <p className="bg-green-soft text-[11px] font-semibold tracking-wide text-ink-muted uppercase px-5 py-2">
        {searching ? 'Search results' : 'Recently played with'}
      </p>

      {searching ? (
        <ul className="max-h-80 overflow-y-auto">
          {results.length === 0 ? (
            <li className="px-5 py-3 text-sm text-ink-muted">No players found.</li>
          ) : (
            results.map((player) => (
              <li
                key={player.id}
                className="flex items-center justify-between gap-3 px-5 py-3 border-t border-border first:border-t-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    src={`${BACKEND_URL}/users/${player.id}/picture`}
                    initials={initials(player)}
                    size={40}
                    color={avatarColor(String(player.id))}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {player.firstName} {player.lastName}
                    </p>
                    <p className="text-[13px] text-ink-muted">ELO {player.elo}</p>
                  </div>
                </div>
                {addButton(relationshipOf(player), player.id)}
              </li>
            ))
          )}
        </ul>
      ) : (
        <ul className="max-h-80 overflow-y-auto">
          {recentPlayers.length === 0 ? (
            <li className="px-5 py-3 text-sm text-ink-muted">No one to show yet.</li>
          ) : (
            recentPlayers.map((player) => (
              <li
                key={player.id}
                className="flex items-center justify-between gap-3 px-5 py-3 border-t border-border first:border-t-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    src={`${BACKEND_URL}/users/${player.id}/picture`}
                    initials={initials(player)}
                    size={40}
                    color={avatarColor(String(player.id))}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {player.firstName} {player.lastName}
                    </p>
                    <p className="text-[13px] text-ink-muted">
                      {formatDayTime(player.when)} · ELO {player.elo}
                    </p>
                  </div>
                </div>
                {addButton(relationshipOf(player), player.id)}
              </li>
            ))
          )}
        </ul>
      )}
    </article>

    {/* Confirm before revoking a sent request. open is true whenever a user is
        staged for revoke; confirming runs the (optimistic) cancel. */}
    <ConfirmDialog
      open={revokeUserId !== null}
      title="Revoke friend request?"
      message="This cancels the friend request you sent. You can always send a new one later."
      confirmLabel="Revoke"
      destructive
      onConfirm={() => {
        handleCancel(revokeUserId)
        setRevokeUserId(null)
      }}
      onCancel={() => setRevokeUserId(null)}
    />
    </>
  )
}
