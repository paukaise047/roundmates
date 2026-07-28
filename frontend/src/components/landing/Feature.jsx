// Reusable two-column landing section: text on one side, a visual card on the other.
// `reverse` mirrors the layout (visual left / text right) so the two sections alternate.
// The visual itself is passed in as `children`, so this component only owns the layout
// and the text block, not the card.
export default function Feature({ eyebrow, title, description, reverse = false, band = false, children }) {
  // Stack vertically on small screens; sit side by side from the md breakpoint up.
  // flex-row-reverse swaps the visual to the left for the mirrored section.
  const rowDirection = reverse ? 'md:flex-row-reverse' : 'md:flex-row'

  // `band` wraps the content in a faint rounded box. It sits on the centered
  // content row, so the box only spans that width (white gutters on each side)
  // instead of filling the whole screen.
  const boxStyle = band ? 'bg-surface rounded-3xl p-5 sm:p-8 md:p-12' : ''

  return (
    <section className="py-16">
      {/* Centered, narrower than the page so the content sits in from the edges. */}
      <div className="max-w-6xl mx-auto px-6">
        <div
          className={`flex flex-col gap-10 md:items-center md:gap-16 ${rowDirection} ${boxStyle}`}
        >
          {/* Text block */}
          <div className="flex-1">
            <span className="inline-block text-[13px] font-medium text-green-dark bg-green-soft py-1.5 px-3.5 rounded-full">
              {eyebrow}
            </span>
            {/* whitespace-pre-line keeps the "\n" in the title as a real line break. */}
            <h2 className="whitespace-pre-line text-3xl sm:text-[40px] font-bold leading-[1.1] tracking-[-1px] mt-4">
              {title}
            </h2>
            <p className="text-[17px] text-ink-muted mt-4 max-w-md">{description}</p>
          </div>

          {/* Visual panel: faint grid on a soft-green background, card centered inside. */}
          <div className="flex-1 bg-green-soft bg-grid rounded-2xl p-4 sm:p-10 flex justify-center">
            {children}
          </div>
        </div>
      </div>
    </section>
  )
}
