import { useState, useEffect } from 'react'
import { Search, UserPlus, UserCheck, Clock, Check } from 'lucide-react'
import { BACKEND_URL } from '../../config'
import { initials, avatarColor, formatDayTime } from '../../lib/games'
import Avatar from '../ui/Avatar'
import ConfirmDialog from '../ui/ConfirmDialog'
import { useToast } from '../../hooks/useToast'

// Fetch helpers at module scope: stable, no React state, so effects can call
// them without listing them as dependencies.

// Recent opponents I'm not yet connected to. Returns [] on error.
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

// Players matching a name search. Returns [] on error.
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

// Sidebar card for finding players. Shows recent opponents when the search box
// is empty, search matches once you type. `onAdd(userId)` sends a request.
export default function FindPlayers({ onAdd, onCancel }) {
  const showToast = useToast()

  const [query, setQuery] = useState('')
  const [recentPlayers, setRecentPlayers] = useState([])
  const [results, setResults] = useState([])

  // Optimistic button state. `overrides` maps a userId to the relationship to
  // show right now; `sentIds` remembers each request id so Undo can cancel it.
  const [overrides, setOverrides] = useState({})
  const [sentIds, setSentIds] = useState({})

  // User whose request is staged for revoke, or null when the dialog is closed.
  const [revokeUserId, setRevokeUserId] = useState(null)

  // Relationship to show: optimistic override wins, then the search value, then 'none'.
  const relationshipOf = (player) =>
    overrides[player.id] ?? player.relationship ?? 'none'

  // Load recent opponents once. `active` skips the state update if we unmount first.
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

  // Search whenever the query changes; skip while empty. `active` drops
  // out-of-order responses. Debounce: wait 300 ms after the last keystroke, so
  // clearTimeout cancels the pending fetch if the user keeps typing.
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

  // Send a request. Flip to "Sent" immediately; flip back if the call fails.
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

  // Revoke a sent request. Flip back to "Add" right away; flip forward if it
  // fails. Pass the remembered id when we have it, else the parent looks it up.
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

  // The action button; icon and label depend on the relationship:
  // none → "Add", pending_sent → "Sent" (click to revoke),
  // friends / pending_received → plain non-clickable status.
  function addButton(relationship, userId) {
    // Shared sizing; min-w keeps the width steady across labels.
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
      // Open the confirm dialog instead of revoking directly, so a stray click
      // right after "Add" is safe.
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

  // Showing search results, or the recent-opponents list?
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

    {/* Confirm before revoking a sent request; confirming runs the cancel. */}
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
