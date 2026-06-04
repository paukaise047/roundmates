import GameCard from './GameCard'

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
  // PLACEHOLDER faint grid pattern behind the section: two thin line gradients
  // tiled every 40px. Kept inline because the repeating grid is hard to read as
  // Tailwind classes; the section's base color stays the bg-green-soft class.
  const gridPattern = {
    backgroundImage:
      'linear-gradient(rgba(29, 68, 54, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(29, 68, 54, 0.05) 1px, transparent 1px)',
    backgroundSize: '40px 40px',
  }

  return (
    <section className="bg-green-soft pt-12 pb-14" style={gridPattern}>
      <div className="max-w-content mx-auto px-6">
        <div className="flex justify-between items-start mb-7">
          <div>
            <span className="inline-block text-[13px] font-medium text-green-dark bg-white border border-border py-1 px-3 rounded-full">
              Live now
            </span>
            <h2 className="text-[34px] font-bold tracking-[-0.5px] mt-3.5 flex items-center gap-3.5 flex-wrap">
              Games happening in
              <span className="text-[26px] text-white bg-green-dark py-1.5 px-4 rounded-[10px]">
                München ✎
              </span>
            </h2>
            <p className="text-[15px] text-ink-muted mt-2.5">
              Tap any game to join. Sign up only takes 30 seconds.
            </p>
          </div>
          <a
            href="#"
            className="text-sm font-medium text-green-dark whitespace-nowrap mt-1.5 hover:underline"
          >
            See all games →
          </a>
        </div>

        {/* Turn the data array into one GameCard per game.
            key={game.id} lets React track each card; {...game} spreads the
            object's fields as individual props (title, time, host, ...). */}
        <div className="grid grid-cols-3 gap-5">
          {games.map((game) => (
            <GameCard key={game.id} {...game} />
          ))}
        </div>
      </div>
    </section>
  )
}

export default LiveGames
