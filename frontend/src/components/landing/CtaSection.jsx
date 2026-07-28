import { Link } from 'react-router-dom'

// Closing call-to-action at the very bottom of the landing page (above the footer).
// Centered heading, one line of copy, and a single outlined "Get started" button.
export default function CtaSection() {
  return (
    <section className="bg-page py-20 text-center">
      <div className="max-w-content mx-auto px-6">
        <h2 className="text-3xl sm:text-[40px] font-bold tracking-[-1px] text-green-dark">
          Ready for your first match?
        </h2>
        <p className="text-[17px] text-ink mt-3">Join roundmates for free</p>
        <Link
          to="/login"
          className="inline-block mt-6 text-[15px] font-semibold text-green-dark bg-page border border-border rounded-xl py-3 px-6 hover:bg-green-soft"
        >
          Get started →
        </Link>
      </div>
    </section>
  )
}
