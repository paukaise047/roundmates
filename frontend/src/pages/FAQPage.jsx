import Card from "../components/ui/Card";

// Answers to the questions players actually ask about the result/dispute
// flow. One array so the markup below stays short — same pattern as
// TermsAndServicesPage.
const sections = [
  {
    heading: "What happens if the host doesn't submit any results?",
    text: "If a host doesn't submit any results within 24 hours of the scheduled start time, the game is marked as having no results. For Elo games this counts against the host — after 3 such games, hosting is disabled for 30 days. Casual games don't count towards this, since there's no ELO at stake.",
  },
  {
    heading: "How does reviewing and disputing results work?",
    text: "Once the host submits results, every other player has 24 hours to confirm or dispute each round. If you don't respond in time, you're automatically counted as confirming.",
  },
  {
    heading: "What happens if I dispute a round?",
    text: "In this first review window, even a single dispute is enough to send the round back to the host to double-check. It doesn't block the result by itself — the host simply gets a chance to correct it.",
  },
  {
    heading: "What happens after the host corrects a disputed round?",
    text: "Players get one final 24-hour window to review the correction. This time it takes at least 2 players disputing the same round for it to be thrown out (marked unresolved — no ELO for that round). A single objection can't override the host's correction on its own.",
  },
  {
    heading: "What if the host never gets around to correcting a disputed round?",
    text: "If the correction deadline passes with no action, we check how many players originally disputed it. If it was just one person, the round falls back to the original score. If at least 2 people disputed it, it's marked unresolved and doesn't count for ELO.",
  },
  {
    heading: "How many games can I host per month?",
    text: "Free accounts can host up to 3 games per month. Premium accounts can host unlimited games.",
  },
  {
    heading: "What if I report a missing round?",
    text: "You can flag it while results are under review, and the host is notified to add it. If the host doesn't add it within 24 hours, the flag clears automatically so the game can still finish.",
  },
];

export default function FAQPage() {
  return (
    <div className="flex justify-center px-6 py-10">
      <Card className="w-full max-w-2xl">
        <h1 className="text-3xl font-bold mb-2">Frequently Asked Questions</h1>
        <p className="text-sm text-ink-muted mb-6">
          How results, reviews, and disputes work on roundmates.
        </p>

        {sections.map((section) => (
          <section key={section.heading} className="mb-6">
            <h2 className="text-lg font-semibold mb-2">{section.heading}</h2>
            <p className="text-sm text-ink-muted leading-relaxed">{section.text}</p>
          </section>
        ))}
      </Card>
    </div>
  );
}
