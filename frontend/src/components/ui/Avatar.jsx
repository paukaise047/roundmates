import { useState } from 'react';

export default function Avatar({ initials, src, size = 36, color = 'var(--color-green)', blur = false }) {

  // If the image fails to load (404 etc.), we fall back to the initials circle.
  const [imgFailed, setImgFailed] = useState(false);

  const style = {
    width: size,
    height: size,
    background: color,
    fontSize: size * 0.4,
  }

  // When blur is on, add Tailwind's blur-sm so the avatar is hidden (used on the
  // public landing page). Empty string otherwise, so nothing changes.
  const blurClass = blur ? ' blur-sm' : ''

  // Show the real photo if a src was given and it hasn't errored out.
  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={initials}
        onError={() => setImgFailed(true)}
        className={'inline-flex rounded-full object-cover border-2 border-card shrink-0 bg-white' + blurClass}
        style={{ width: size, height: size }}
      />
    )
  }

  return (
    <span
      className={'inline-flex items-center justify-center rounded-full text-white font-semibold border-2 border-card shrink-0' + blurClass}
      style={style}>
      {initials}
    </span>
  )
}