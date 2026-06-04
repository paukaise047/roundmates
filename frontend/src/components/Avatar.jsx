export default function Avatar({ initials, size = 36, color = 'var(--color-green)' }) {

  const style = {
    width: size,
    height: size,
    background: color,
    fontSize: size * 0.4,
  }

  return (
    <span 
      className="inline-flex items-center justify-center rounded-full text-white font-semibold border-2 border-card shrink-0"
      style={style}>
      {initials}
    </span>
  )
}