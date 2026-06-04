import Avatar from './Avatar'
import './GameCard.css'

// One live game card. It receives a single game as props (destructured below).
// `players` is the list of people already in; `total` is how many the game needs.
function GameCard({ title, time, eloRange, total, players, bringing, host }) {
  // How many open spots are left, e.g. 4 total - 3 joined = 1 open.
  const slotsOpen = total - players.length

  // Build an array [0, 1, ...] for the empty "+" circles so we can map over it.
  // Array.from with { length } makes an array of that size; we only need the index.
  const emptySlots = Array.from({ length: slotsOpen }, (_, index) => index)

  return (
    <article className="card">
      <div className="card-bar" />

      <div className="card-body">
        <div className="card-top">
          <div>
            <h3 className="card-title">{title}</h3>
            <p className="card-meta">{time}</p>
          </div>
          {/* Only show the ELO chip if this game has a range. */}
          {eloRange && <span className="card-elo">ELO {eloRange}</span>}
        </div>

        <p className="card-players-label">
          Players ({players.length}/{total})
        </p>

        <div className="card-players">
          {players.map((player) => (
            <Avatar
              key={player.initials}
              initials={player.initials}
              color={player.color}
            />
          ))}

          {emptySlots.map((index) => (
            <span key={index} className="card-slot">+</span>
          ))}

          <span className="card-slot-count">
            {slotsOpen} slot{slotsOpen === 1 ? '' : 's'} open
          </span>
        </div>

        {bringing && <span className="card-bringing">✓ {bringing}</span>}
      </div>

      <div className="card-footer">
        <div className="card-host">
          <Avatar initials={host.initials} size={30} color="var(--green-dark)" />
          <span className="card-host-name">{host.name}</span>
        </div>
        <a href="#" className="card-join">Join game</a>
      </div>
    </article>
  )
}

export default GameCard
