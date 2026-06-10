import { Trash2 } from 'lucide-react'
import PlayerSelect from './PlayerSelect'

// One round (set) inside the Enter-results modal: a header with the round
// number + trash button, the 4 player dropdowns (Team A / Team B), and the
// two score inputs with their team labels underneath.
// Props:
//   round       — this round's data { aPlayer1, aPlayer2, bPlayer1, bPlayer2, scoreA, scoreB }
//   roundNumber — the number shown in the header ("Round 1")
//   players     — the list of players for the dropdowns
//   onChange    — called with (field, value) when any field changes
//   onRemove    — called when the trash button is clicked

// Label under a team's score field. If both of the team's players are picked
// we show their first names ("Jonas & Tim"); otherwise a fallback ("Team A").
function teamLabel(round, players, tone) {
  const ids = tone === 'a' ? [round.aPlayer1, round.aPlayer2] : [round.bPlayer1, round.bPlayer2]
  // Turn each chosen id into that player's first name, dropping empty slots.
  const names = ids
    .map((id) => players.find((player) => player.id === id))
    .filter(Boolean)
    .map((player) => player.firstName)

  if (names.length === 2) {
    return `${names[0]} & ${names[1]}`
  }
  return tone === 'a' ? 'Team A' : 'Team B'
}

export default function RoundCard({ round, roundNumber, players, onChange, onRemove }) {
  return (
    <div className="border border-border rounded-xl overflow-hidden">
      {/* Round header: "Round 1" + trash icon to remove it. */}
      <div className="flex items-center justify-between bg-[#f8faf9] px-4 py-1.5">
        <span className="text-xs font-bold tracking-wide text-ink-muted">
          Round {roundNumber}
        </span>
        <button
          onClick={onRemove}
          className="text-ink-muted hover:text-loss cursor-pointer"
        >
          <Trash2 size={15} />
        </button>
      </div>

      {/* Body: team labels, the 4 player dropdowns, and the two scores. */}
      <div className="px-4 py-4">
        <div className="flex items-center gap-3 mb-3">
          <p className="w-16 shrink-0 text-[13px] font-semibold text-green-dark">Team A</p>
          <div className="flex-1 grid grid-cols-2 gap-3">
            <PlayerSelect
              value={round.aPlayer1}
              onChange={(value) => onChange('aPlayer1', value)}
              players={players}
              tone="a"
            />
            <PlayerSelect
              value={round.aPlayer2}
              onChange={(value) => onChange('aPlayer2', value)}
              players={players}
              tone="a"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <p className="w-16 shrink-0 text-[13px] font-semibold text-[#d97706]">Team B</p>
          <div className="flex-1 grid grid-cols-2 gap-3">
            <PlayerSelect
              value={round.bPlayer1}
              onChange={(value) => onChange('bPlayer1', value)}
              players={players}
              tone="b"
            />
            <PlayerSelect
              value={round.bPlayer2}
              onChange={(value) => onChange('bPlayer2', value)}
              players={players}
              tone="b"
            />
          </div>
        </div>

        {/* Two score inputs with a dash between them. */}
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <input
              type="number"
              value={round.scoreA}
              onChange={(event) => onChange('scoreA', event.target.value)}
              className="w-full h-10 rounded-lg bg-[#f8faf9] text-center text-xl font-bold text-ink outline-none"
            />
            <p className="text-[11px] text-ink-muted text-center mt-1">
              {teamLabel(round, players, 'a')}
            </p>
          </div>
          <span className="text-ink-muted mt-2.5">–</span>
          <div className="flex-1">
            <input
              type="number"
              value={round.scoreB}
              onChange={(event) => onChange('scoreB', event.target.value)}
              className="w-full h-10 rounded-lg bg-[#f8faf9] text-center text-xl font-bold text-ink outline-none"
            />
            <p className="text-[11px] text-ink-muted text-center mt-1">
              {teamLabel(round, players, 'b')}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
