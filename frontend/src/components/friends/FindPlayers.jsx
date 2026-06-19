import { useState, useEffect } from 'react'
import { Search, UserPlus } from 'lucide-react'
import { API_BASE_URL } from '../../config'
import { initials, avatarColor, formatDayTime } from '../../lib/games'
import Avatar from '../ui/Avatar'

// Fetch helpers live at module scope (outside the component) so they are stable
// — they take everything they need as arguments and never touch React state, so
// the effects below can call them without listing them as dependencies.

// Recent opponents I am not yet connected to. Returns [] on any error.
async function fetchOpponents() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/friends/recent-opponents`, {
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
      `${API_BASE_URL}/api/users/search?q=${encodeURIComponent(term)}`,
      { credentials: 'include' }
    )
    if (!res.ok) throw new Error('Request failed')
    return await res.json()
  } catch {
    return []
  }
}

// Sidebar card for finding new players. It manages its own search box and the
// "recent opponents" list. When the search box is empty we show recent
// opponents; once you type, we show search matches. `onAdd(userId)` is called
// when Add is pressed; the parent sends the request and we reload our lists.
export default function FindPlayers({ onAdd }) {
  const [query, setQuery] = useState('')
  const [opponents, setOpponents] = useState([])
  const [results, setResults] = useState([])

  // Load recent opponents once. The `active` flag stops us setting state if the
  // component unmounts before the fetch finishes.
  useEffect(() => {
    let active = true
    async function load() {
      const data = await fetchOpponents()
      if (active) setOpponents(data)
    }
    load()
    return () => {
      active = false
    }
  }, [])

  // Re-run the search whenever the query changes. We skip fetching while it is
  // empty (recent opponents are shown instead), so there is no state update on
  // that path. The `active` flag also drops out-of-order responses.
  useEffect(() => {
    const term = query.trim()
    if (term === '') return
    let active = true
    async function run() {
      const data = await fetchSearch(term)
      if (active) setResults(data)
    }
    run()
    return () => {
      active = false
    }
  }, [query])

  // Send the request, then refresh both lists so the button state updates.
  async function handleAdd(userId) {
    await onAdd(userId)
    const opp = await fetchOpponents()
    setOpponents(opp)
    if (query.trim() !== '') {
      const data = await fetchSearch(query.trim())
      setResults(data)
    }
  }

  // Pick the Add button's label + whether it is disabled, from the relationship.
  function addButton(relationship, userId) {
    const labels = {
      friends: 'Friends',
      pending_sent: 'Sent',
      pending_received: 'Pending',
    }
    const disabled = relationship && relationship !== 'none'
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => handleAdd(userId)}
        className="shrink-0 inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-green-dark rounded-lg py-2 px-3 hover:bg-green disabled:bg-border disabled:text-ink-muted disabled:cursor-default"
      >
        <UserPlus size={16} /> {labels[relationship] ?? 'Add'}
      </button>
    )
  }

  // Whether we are showing search results or the recent-opponents list.
  const searching = query.trim() !== ''

  return (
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
            placeholder="Search by name"
            className="w-full border border-green rounded-lg py-2.5 pl-9 pr-4 text-sm placeholder:text-ink-muted"
          />
        </div>
      </div>

      <p className="bg-green-soft text-[11px] font-semibold tracking-wide text-ink-muted uppercase px-5 py-2">
        {searching ? 'Search results' : 'Recent opponents'}
      </p>

      {searching ? (
        <ul>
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
                    src={`${API_BASE_URL}/api/users/${player.id}/picture`}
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
                {addButton(player.relationship, player.id)}
              </li>
            ))
          )}
        </ul>
      ) : (
        <ul>
          {opponents.length === 0 ? (
            <li className="px-5 py-3 text-sm text-ink-muted">No recent opponents.</li>
          ) : (
            opponents.map((player) => (
              <li
                key={player.id}
                className="flex items-center justify-between gap-3 px-5 py-3 border-t border-border first:border-t-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    src={`${API_BASE_URL}/api/users/${player.id}/picture`}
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
                {addButton('none', player.id)}
              </li>
            ))
          )}
        </ul>
      )}
    </article>
  )
}
