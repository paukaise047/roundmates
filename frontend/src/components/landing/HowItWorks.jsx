// The four onboarding steps shown in the dark-green "How it works" section.
// Static content for now; the index in the list gives each card its number.
const steps = [
  {
    title: 'Create your account',
    text: 'Sign up with your email and upload a profile photo. Your ELO starts at 1,000 and adjusts automatically after every ELO game.',
  },
  {
    title: 'Browse the game feed',
    text: 'See open games near you, filtered by ELO and date. Each card shows slots, skill range, and equipment status.',
  },
  {
    title: 'Join with one click',
    text: 'Tap Join on any open game. No messages, no back-and-forth.',
  },
  {
    title: 'Play & level up',
    text: 'After the game, submit the score. Your ELO updates instantly. Sign up and climb the rankings.',
  },
]

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-green-dark text-white py-16">
      <div className="max-w-content mx-auto px-6">
        <h2 className="text-3xl sm:text-[40px] font-bold tracking-[-1px]">How it works</h2>
        <p className="text-[17px] text-white/70 mt-2">
          From sign-up to your first game in under 5 minutes.
        </p>

        {/* One card per step. Stacks on mobile, 2-up on small, 4-up on large screens. */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-10">
          {steps.map((step, index) => (
            <div key={step.title} className="bg-card text-ink rounded-2xl p-6">
              <span className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-green-dark text-white font-semibold">
                {index + 1}
              </span>
              <h3 className="font-bold mt-4">{step.title}</h3>
              <p className="text-sm text-ink-muted mt-2">{step.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
