import './Avatar.css'

// A round avatar showing initials on a colored circle.
// Used for the player row and the host in GameCard.
// `size` is in pixels (default 36). Later we can swap the initials
// for a real photo by adding an <img> here.
function Avatar({ initials, size = 36, color = 'var(--green)' }) {
  // Inline style because the size/color come from props (vary per use),
  // so they can't live in a static CSS file.
  const style = {
    width: size,
    height: size,
    background: color,
    fontSize: size * 0.4,
  }

  return (
    <span className="avatar" style={style}>
      {initials}
    </span>
  )
}

export default Avatar
