import { useState, useEffect } from 'react';

export default function Avatar({ initials, src, size = 36, color = 'var(--color-green)', blur = false }) {

  // If the image fails to load (404 etc.), we fall back to the initials circle.
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const style = {
    width: size,
    height: size,
    background: color,
    fontSize: size * 0.4,
  }

  // When blur is on, soften the avatar (used on the public landing page).
  // blur-[2px] is a light blur — enough to obscure the face without hiding it.
  // Empty string otherwise, so nothing changes.
  const blurClass = blur ? ' blur-[2px]' : ''

  // The initials circle is ALWAYS rendered and sits behind the photo as a
  // placeholder. A just-mounted <img> is transparent until its pixels are
  // decoded, so during that moment we see the person's initials instead of a
  // white gap — this removes the white flash when the round avatars appear on
  // "Show rounds". overflow-hidden + rounded-full clip the photo to the circle.
  // If the photo 404s, onError hides the <img> and the initials stay showing.
  return (
    <span
      className={'relative inline-flex items-center justify-center overflow-hidden rounded-full text-white font-semibold border-2 border-card shrink-0' + blurClass}
      style={style}>
      {initials}
      {src && !imgFailed && (
        <img
          src={src}
          alt={initials}
          onError={() => setImgFailed(true)}
          className="absolute inset-0 h-full w-full rounded-full object-cover"
        />
      )}
    </span>
  )
}