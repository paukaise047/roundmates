import Card from "../components/ui/Card";

// Static "Contact" page. Mostly a sections array like FAQPage, plus one
// highlighted email block with a clickable mailto link.
const sections = [
  {
    heading: "Support & general questions",
    text: "Something not working, or just want to say hi? Send us an email and we'll help you out. We usually reply within a couple of days — it's a small student team, so thanks for your patience.",
  },
  {
    heading: "Feedback",
    text: "roundmates is a work in progress and we'd love to hear what you think. Bug reports, feature ideas, and general feedback are all very welcome at the same address.",
  },
  {
    heading: "Where we are",
    text: "roundmates is built by Team 54 for the SEBA Master course at the Technical University of Munich, Germany.",
  },
];

export default function ContactPage() {
  return (
    <div className="flex justify-center px-6 py-10">
      <Card className="w-full max-w-2xl">
        <h1 className="text-3xl font-bold mb-2">Contact us</h1>
        <p className="text-sm text-ink-muted mb-6">
          Get in touch with the roundmates team.
        </p>

        {/* Highlighted email block — the main way to reach us. */}
        <div className="mb-6 rounded-xl bg-green-soft px-4 py-3">
          <p className="text-sm text-ink-muted">Email us at</p>
          <a
            href="mailto:<YOUR_GMAIL_ADDRESS>"
            className="text-green font-semibold underline"
          >
            <YOUR_GMAIL_ADDRESS>
          </a>
        </div>

        {sections.map((section) => (
          <section key={section.heading} className="mb-6">
            <h2 className="text-lg font-semibold mb-2">{section.heading}</h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              {section.text}
            </p>
          </section>
        ))}
      </Card>
    </div>
  );
}
