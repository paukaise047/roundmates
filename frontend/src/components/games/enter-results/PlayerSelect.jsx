// One dropdown to pick a player for a single team slot. Reused 4× per round.
// Props:
//   value    — the currently selected player id (or '' for none)
//   onChange — called with the new player id when the user picks someone
//   players  — the list of players to offer
//   tone     — 'a' (green) or 'b' (amber) so Team A/B selects look different
function shortName(player) {
  // "Jonas W." = first name + first letter of last name.
  return `${player.firstName} ${player.lastName[0]}.`
}

export default function PlayerSelect({ value, onChange, players, tone, disabled = false }) {
  const styles =
    tone === 'a'
      ? 'bg-green-soft text-green-dark border border-green'
      : 'bg-[#fff8ed] text-[#d97706] border border-[#d97706]'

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
          {shortName(player)}
        </option>
      ))}
    </select>
  )
}
