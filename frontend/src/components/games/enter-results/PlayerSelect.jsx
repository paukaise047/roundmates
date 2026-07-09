// One dropdown to pick a player for a single team slot. Reused 4× per round.
// Props:
//   value    — the currently selected player id (or '' for none)
//   onChange — called with the new player id when the user picks someone
//   players  — the list of players to offer
//   tone     — 'a' (green) or 'b' (amber) so Team A/B selects look different
export default function PlayerSelect({ value, onChange, players, tone, disabled = false }) {
  const styles =
    tone === 'a'
      ? 'bg-green-soft text-green-dark'
      : 'bg-amber-50 text-amber-600'

  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      className={`w-full h-9 px-3 rounded-lg text-[13px] font-medium ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      } ${styles}`}
    >
      <option value="">Select player...</option>
      {players.map((player) => (
        <option key={player.id} value={player.id}>
          {/* Full first + last name — a last-name initial alone can't tell
              apart e.g. two players both called "Lisa" (Müller vs. Meyer). */}
          {player.firstName} {player.lastName}
        </option>
      ))}
    </select>
  )
}
