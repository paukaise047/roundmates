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
// `isElo` (default true) is false for Casual games, which don't affect ELO: we
// then hide the per-round and total-ELO bits and show a "Casual" chip instead.
// `noResults` (default false) is true when the host never entered results: the
// whole card greys out and shows a "No results submitted" chip.
// `onReport` (optional) opens the "Report a player" popup for this game. Left
// undefined on the landing-page showcase cards, which have no real game
// behind them, so the link there simply doesn't render.
export default function ResultCard({ place, datetime, players, wins, losses, eloDelta, rounds, expandable = true, isElo = true, noResults = false, onReport }) {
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
  // A no-result game has no record to color, so its bar stays grey.
  let barColor = 'bg-border'
  if (!noResults && overall === 'win') {
    barColor = 'bg-green-dark'
  } else if (!noResults && overall === 'loss') {
    barColor = 'bg-loss'
  }

  // Total-ELO text color follows the SIGN of the total (positive → green,
  // negative → red, zero → muted), matching how each round colors its own ELO.
  let deltaColor = 'text-ink-muted'
  if (eloDelta > 0) {
    deltaColor = 'text-green-dark'
  } else if (eloDelta < 0) {
    deltaColor = 'text-loss'
  }

  // "Jonas W., Helen V." — every player who took part, no "vs" (teams change
  // between rounds, so there isn't one fixed opponent).
  const names = players.map((player) => player.name).join(', ')

  return (
    // A no-result game is muted: grey surface and no shadow so it reads as
    // "nothing to show here" next to the normal cards.
    <article
      className={`border border-border rounded-card overflow-hidden ${
        noResults ? 'bg-surface' : 'bg-card shadow-card'
      }`}
    >
      {/* Top bar: colored by the overall win/loss record. */}
      <div className={`h-1 ${barColor}`} />

      <div className="p-4.5">
        <div className="flex justify-between items-start gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold">{place}</h3>
              {/* Casual games don't affect ELO, so we tag them here and drop the
                  ELO footer entirely (rather than leaving an empty footer bar). */}
              {!isElo && !noResults && (
                <span className="text-[11px] font-medium py-0.5 px-2 rounded-full border bg-surface border-ink-muted/20 text-ink-muted">
                  Casual
                </span>
              )}
            </div>
            <p className="text-[13px] text-ink-muted mt-1">{datetime}</p>
          </div>
          {/* No-result game: a grey chip in place of the record pills. */}
          {noResults ? (
            <span className="text-xs font-medium py-1 px-2.5 rounded-full border bg-surface border-ink-muted/20 text-ink-muted shrink-0">
              No results submitted
            </span>
          ) : (
            /* Win/loss record pills — only when the game actually has rounds. */
            rounds.length > 0 && (
              <div className="flex gap-1.5 shrink-0">
                <span className="text-xs font-medium py-1 px-2.5 rounded-full border text-green-dark border-green-dark">
                  {wins} {wins === 1 ? 'Win' : 'Wins'}
                </span>
                <span className="text-xs font-medium py-1 px-2.5 rounded-full border text-loss border-loss">
                  {losses} {losses === 1 ? 'Loss' : 'Losses'}
                </span>
              </div>
            )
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

        {onReport && (
          <button
            onClick={onReport}
            className="mt-2 text-xs font-medium text-ink-muted underline hover:text-loss cursor-pointer"
          >
            Report a player
          </button>
        )}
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

      {/* Expanded: one row per round. The user's team is always on the left,
          and the whole row is tinted green (won) or red (lost). */}
      {showRounds && rounds.length > 0 && (
        <div className="px-4.5 py-3 flex flex-col gap-2">
          {rounds.map((round) => {
            // A round the players never agreed on: no win/loss, so it's greyed
            // out and labelled instead of tinted green/red.
            const isUnresolved = round.phase === 'Unresolved'
            // Score text stays muted for an unresolved round; otherwise it
            // follows the win/loss color.
            const scoreColor = isUnresolved ? 'text-ink-muted' : roundColor(round.result)
            return (
            <div
              key={round.number}
              className={`rounded-lg p-3 ${isUnresolved ? 'bg-surface' : roundBg(round.result)}`}
            >
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-[13px] font-medium text-ink-muted">
                  Round {round.number}
                </span>
                {/* Right slot: "Unresolved round" for an unsettled round, the
                    per-round ELO for an ELO game, or nothing for a Casual one. */}
                {isUnresolved ? (
                  <span className="text-[13px] font-semibold text-ink-muted">
                    Unresolved round
                  </span>
                ) : (
                  isElo && (
                    /* formatEloDelta returns null until the backend sends it → "—". */
                    <span className={`text-[13px] font-semibold ${roundColor(round.result)}`}>
                      {formatEloDelta(round.eloDelta) ?? '—'}
                    </span>
                  )
                )}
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
                {/* en dash between the scores; the left score is "your" team. */}
                <span className={`text-sm font-bold ${scoreColor}`}>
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
            )
          })}
        </div>
      )}

      {/* Total ELO change across all rounds — only for ELO games. Casual games
          are tagged next to the spot name instead, and a no-result game has no
          total, so both skip the footer. */}
      {isElo && !noResults && (
        <div className="border-t border-border py-3 px-4.5">
          {/* Colored by the sign of the total ELO; placeholder until the backend sends it. */}
          <span className={`text-sm font-semibold ${deltaColor}`}>
            {eloDelta == null ? 'ELO —' : `${formatEloDelta(eloDelta)} ELO`}
          </span>
        </div>
      )}
    </article>
  )
}
