import GameCard from './GameCard'
import './LiveGames.css'

// Hardcoded demo data for now (no backend yet). Each object is one game.
// Later this list will come from an API call.
const games = [
  {
    id: 1,
    title: 'Olympia Park Nordhang',
    time: 'Today · 17:00',
    eloRange: null,
    total: 4,
    players: [
      { initials: 'MK', color: '#3d8c73' },
      { initials: 'JW', color: '#c47f3d' },
      { initials: 'AB', color: '#5b6b64' },
    ],
    bringing: 'Mia is bringing the set',
    host: { initials: 'MK', name: 'Mia K.' },
  },
  {
    id: 2,
    title: 'Englischer Garten',
    time: 'Tomorrow · 17:00',
    eloRange: null,
    total: 4,
    players: [
      { initials: 'LR', color: '#3d8c73' },
      { initials: 'TK', color: '#8a5cc4' },
      { initials: 'AM', color: '#c47f3d' },
    ],
    bringing: 'Lea is bringing the set',
    host: { initials: 'LR', name: 'Lea R.' },
  },
  {
    id: 3,
    title: 'Westpark Süd',
    time: 'Tomorrow · 19:30',
    eloRange: '900–1150',
    total: 4,
    players: [
      { initials: 'PL', color: '#3d8c73' },
      { initials: 'SD', color: '#4a90c4' },
    ],
    bringing: null,
    host: { initials: 'PL', name: 'Paul L.' },
  },
]

function LiveGames() {
  return (
    <section className="games">
      <div className="games-inner">
        <div className="games-head">
          <div>
            <span className="games-pill">Live now</span>
            <h2 className="games-title">
              Games happening in
              <span className="games-city">München ✎</span>
            </h2>
            <p className="games-sub">
              Tap any game to join. Sign up only takes 30 seconds.
            </p>
          </div>
          <a href="#" className="games-seeall">See all games →</a>
        </div>

        {/* Turn the data array into one GameCard per game.
            key={game.id} lets React track each card; {...game} spreads the
            object's fields as individual props (title, time, host, ...). */}
        <div className="games-row">
          {games.map((game) => (
            <GameCard key={game.id} {...game} />
          ))}
        </div>
      </div>
    </section>
  )
}

export default LiveGames
