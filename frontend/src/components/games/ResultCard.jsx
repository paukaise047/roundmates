import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import Avatar from '../ui/Avatar'
import { formatEloDelta } from '../../lib/games'

// Text color for one round's score / ELO, from the user's perspective.
// 'win' → green, 'loss' → red, null (tie or user not in the round) → muted.
function roundColor(result) {
  if (result === 'win') return 'text-green-dark'
  if (result === 'loss') return 'text-loss'
  return 'text-ink-muted'
}

// Background tint for one round row: light green when the user won it, light red
// when they lost, neutral otherwise.
function roundBg(result) {
  if (result === 'win') return 'bg-green-soft'
  if (result === 'loss') return 'bg-loss-soft'
  return 'bg-surface'
}

// One past-game result card. A game is made of several rounds; the collapsed
// card summarizes them (who played, the user's win/loss record, total ELO), and
// "Show rounds" reveals each round's teams, score and ELO change.
// `players` and each round's `teamA`/`teamB` are avatar objects
// { id, initials, color, src, name } shaped by toResultProps in GamesPage.
// `expandable` (default true) shows the "Show rounds" toggle and starts
// collapsed — the My Games behavior. The landing-page showcase passes false, so
// there's no button and the rounds are always visible.
export default function ResultCard({ place, datetime, players, wins, losses, eloDelta, rounds, expandable = true }) {
  // Whether the per-round detail section is open.
  const [expanded, setExpanded] = useState(false)

  // When the card isn't expandable, the rounds are always shown; otherwise they
  // follow the toggle state.
  const showRounds = expandable ? expanded : true

  // The overall result across rounds, from the user's perspective. Drives the
  // top-bar and total-ELO colors. null when tied or when we have no rounds.
  let overall = null
  if (wins > losses) {
    overall = 'win'
  } else if (losses > wins) {
    overall = 'loss'
  }

  // Top bar: green for a winning record, red for a losing one, grey otherwise.
  let barColor = 'bg-border'
  // Total-ELO text color matches the record, or stays muted when neutral.
  let deltaColor = 'text-ink-muted'
  if (overall === 'win') {
    barColor = 'bg-green-dark'
    deltaColor = 'text-green-dark'
  } else if (overall === 'loss') {
    barColor = 'bg-loss'
    deltaColor = 'text-loss'
  }

  // "Jonas W., Helen V." — every player who took part, no "vs" (teams change
  // between rounds, so there isn't one fixed opponent).
  const names = players.map((player) => player.name).join(', ')

  return (
    <article className="bg-card border border-border rounded-card overflow-hidden shadow-card">
      {/* Top bar: colored by the overall win/loss record. */}
      <div className={`h-1 ${barColor}`} />

      <div className="p-4.5">
        <div className="flex justify-between items-start gap-2">
          <div>
            <h3 className="font-semibold">{place}</h3>
            <p className="text-[13px] text-ink-muted mt-1">{datetime}</p>
          </div>
          {/* Win/loss record pills — only when the game actually has rounds. */}
          {rounds.length > 0 && (
            <div className="flex gap-1.5 shrink-0">
              <span className="text-xs font-medium py-1 px-2.5 rounded-full border text-green-dark border-green-dark">
                {wins} W
              </span>
              <span className="text-xs font-medium py-1 px-2.5 rounded-full border text-loss border-loss">
                {losses} L
              </span>
            </div>
          )}
        </div>

        {/* Everyone who played: stacked avatars + their names. */}
        <div className="flex items-center gap-2.5 mt-3">
          {/* -space-x-2 overlaps the avatars slightly. */}
          <div className="flex -space-x-2">
            {players.map((player) => (
              <Avatar
                key={player.id}
                initials={player.initials}
                size={28}
                color={player.color}
                src={player.src}
              />
            ))}
          </div>
          <span className="text-[13px] text-ink-muted">{names}</span>
        </div>
      </div>

      {/* Toggle for the per-round detail — only on expandable cards with rounds. */}
      {expandable && rounds.length > 0 && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full border-t border-border py-2.5 px-4.5 flex items-center justify-center gap-1 text-sm font-semibold text-green-dark hover:bg-green-soft cursor-pointer"
        >
          {expanded ? (
            <ChevronUp size={16} strokeWidth={2.75} />
          ) : (
            <ChevronDown size={16} strokeWidth={2.75} />
          )}
          {expanded ? 'Hide rounds' : 'Show rounds'}
        </button>
      )}

      {/* Expanded: one row per round. The user's team is always on the right,
          and the whole row is tinted green (won) or red (lost). */}
      {showRounds && rounds.length > 0 && (
        <div className="px-4.5 py-3 flex flex-col gap-2">
          {rounds.map((round) => (
            <div key={round.number} className={`rounded-lg p-3 ${roundBg(round.result)}`}>
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-[13px] font-medium text-ink-muted">
                  Round {round.number}
                </span>
                {/* formatEloDelta returns null until the backend sends it → "—". */}
                <span className={`text-[13px] font-semibold ${roundColor(round.result)}`}>
                  {formatEloDelta(round.eloDelta) ?? '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex -space-x-2">
                  {round.leftTeam.map((player) => (
                    <Avatar
                      key={player.id}
                      initials={player.initials}
                      size={24}
                      color={player.color}
                      src={player.src}
                    />
                  ))}
                </div>
                {/* en dash between the scores; the right score is "your" team. */}
                <span className={`text-sm font-bold ${roundColor(round.result)}`}>
                  {round.leftScore} – {round.rightScore}
                </span>
                <div className="flex -space-x-2">
                  {round.rightTeam.map((player) => (
                    <Avatar
                      key={player.id}
                      initials={player.initials}
                      size={24}
                      color={player.color}
                      src={player.src}
                    />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Total ELO change across all rounds (placeholder until the backend sends it). */}
      <div className="border-t border-border py-3 px-4.5">
        <span className={`text-sm font-semibold ${deltaColor}`}>
          {eloDelta == null ? 'ELO —' : `${formatEloDelta(eloDelta)} ELO`}
        </span>
      </div>
    </article>
  )
}
