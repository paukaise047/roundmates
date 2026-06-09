import FriendsToolbar from '../components/friends/FriendsToolbar'
import FriendRow from '../components/friends/FriendRow'
import FriendRequests from '../components/friends/FriendRequests'
import FindPlayers from '../components/friends/FindPlayers'

// --- Mock data (no backend yet) ---------------------------------------------
// These arrays stand in for what the API will return later. The shapes here are
// the contract: when the backend exists, we replace these constants with a fetch
// that returns the same fields, and the components below won't need to change.

const friends = [
  {
    id: 1,
    name: 'Tobias Lutz',
    initials: 'TL',
    color: '#4a90c4',
    elo: 1227,
    eloDelta: 18, // positive = climbing (green ▲)
    lastGameWhen: 'Yesterday',
    lastGamePlace: 'Englischer Garten',
    results: ['W', 'W', 'L', 'L', 'L'],
    wins: 3,
    losses: 2,
    gamesTogether: 12,
    winRate: 67,
  },
  {
    id: 2,
    name: 'Lea Hoffmann',
    initials: 'LH',
    color: '#c47f3d',
    elo: 1342,
    eloDelta: 41,
    lastGameWhen: '2 days ago',
    lastGamePlace: 'Westpark',
    results: ['W', 'W', 'W', 'L', 'W'],
    wins: 4,
    losses: 1,
    gamesTogether: 7,
    winRate: 71,
  },
  {
    id: 3,
    name: 'Mara Köhler',
    initials: 'MK',
    color: '#8a5cc4',
    elo: 1184,
    eloDelta: -12, // negative = dropping (red ▼)
    lastGameWhen: '4 days ago',
    lastGamePlace: 'Olympiapark',
    results: ['L', 'W', 'L', 'W', 'L'],
    wins: 2,
    losses: 3,
    gamesTogether: 18,
    winRate: 56,
  },
  {
    id: 4,
    name: 'Finn Albrecht',
    initials: 'FA',
    color: '#3d8c73',
    elo: 1265,
    eloDelta: 0, // flat (grey —)
    lastGameWhen: '1 week ago',
    lastGamePlace: 'Hirschgarten',
    results: ['W', 'W', 'W', 'L', 'L'],
    wins: 3,
    losses: 2,
    gamesTogether: 4,
    winRate: 50,
  },
]

const friendRequests = [
  { id: 1, initials: 'AB', name: 'Anna Brenner', mutual: 2, color: '#1a201d' },
  { id: 2, initials: 'MS', name: 'Manish Shander', mutual: 0, color: '#c47f3d' },
  { id: 3, initials: 'CM', name: 'Clara Mendel', mutual: 5, color: '#4a90c4' },
]

const recentOpponents = [
  { id: 1, name: 'Niklas Brandt', color: '#8aab7a', when: 'Yesterday', elo: 1240 },
  { id: 2, name: 'Emma Voß', color: '#cc8d6e', when: '3 days ago', elo: 1305 },
  { id: 3, name: 'Theo Reinhart', color: '#7a8fb5', when: 'Last week', elo: 1180 },
  { id: 4, name: 'Lina Kuhn', color: '#a87fc4', when: 'Last week', elo: 1290 },
]

// Header summary numbers. friendsCount also feeds the "All" filter pill.
const stats = { friendsCount: 24, sameEloCount: 8, playedThisWeek: 3 }

export default function FriendsPage() {
  return (
    <div className="max-w-content mx-auto px-6 py-8">
      {/* Page header: title + subtitle on the left, two stats on the right. */}
      <header className="flex items-start justify-between gap-6 mb-8">
        <div>
          <h1 className="text-[34px] font-bold tracking-[-0.5px]">Your Friends</h1>
          <p className="text-ink-muted mt-1">
            See who's playing, who's free, and pull together your next round.
          </p>
        </div>
        <div className="flex gap-8 shrink-0 pt-2">
          <div>
            <p className="text-2xl font-bold">{stats.friendsCount}</p>
            <p className="text-sm text-ink-muted">Friends</p>
          </div>
          <div>
            <p className="text-2xl font-bold">{stats.playedThisWeek}</p>
            <p className="text-sm text-ink-muted">Played this week</p>
          </div>
        </div>
      </header>

      {/* Two columns on large screens; stacks to one column on small screens. */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
        {/* Main column: search/filter toolbar, then the friend rows. */}
        <div className="flex flex-col gap-4">
          <FriendsToolbar
            friendsCount={stats.friendsCount}
            sameEloCount={stats.sameEloCount}
          />
          {friends.map((friend) => (
            <FriendRow key={friend.id} friend={friend} />
          ))}
        </div>

        {/* Sidebar: friend requests, then find-players. */}
        <aside className="flex flex-col gap-6">
          <FriendRequests requests={friendRequests} />
          <FindPlayers opponents={recentOpponents} />
        </aside>
      </div>
    </div>
  )
}
