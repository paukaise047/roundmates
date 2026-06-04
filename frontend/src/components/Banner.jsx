export default function Banner() {
  // PLACEHOLDER background — a dark gradient standing in for the real photo.
  // Kept as an inline style because a two-layer gradient is hard to read as
  // Tailwind utility classes; swap this for a real background image later.
  const background = {
    background:
      'linear-gradient(90deg, rgba(0, 0, 0, 0.65), rgba(0, 0, 0, 0.15)), linear-gradient(120deg, #2b2418, #1d4436)',
  }

  return (
    <section className="h-[400px] flex items-center text-white" style={background}>
      <div className="max-w-content w-full mx-auto px-6">
        <h1 className="text-[52px] font-bold leading-[1.08] tracking-[-1px] mb-4">
          a great game
          <br />
          always needs <span className="text-mint">four</span>
        </h1>
        <p className="text-[17px] mb-6 opacity-90">
          Free matchmaking, filter by ELO and have fun.
        </p>
        <div className="flex gap-3">
          <a
            href="#"
            className="text-[15px] font-medium py-2.75 px-5 rounded-lg bg-green text-white hover:bg-green-dark"
          >
            Get started
          </a>
          <a
            href="#"
            className="text-[15px] font-medium py-2.75 px-5 rounded-lg bg-white/12 text-white border border-white/40 hover:bg-white/22"
          >
            How it works ›
          </a>
        </div>
      </div>
    </section>
  )
}
