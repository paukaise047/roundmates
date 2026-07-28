import Card from "../components/ui/Card";

// Static, plain-English privacy copy. Mock text for a student project — not
// legal advice. Same sections-array pattern as FAQPage.
const sections = [
  {
    heading: "What we collect",
    text: "When you create an account we store your email address and the profile details you give us (like your display name and picture). As you play, we keep your game results and ELO rating. If you use Discover, we use your approximate location to show games near you.",
  },
  {
    heading: "How we use it",
    text: "We use your data to run the core features: matching you with games, tracking ratings and leaderboards, showing you friends, and letting you host and join games. We don't sell your data to anyone.",
  },
  {
    heading: "Cookies",
    text: "We use a small number of cookies to keep you logged in and to remember basic preferences. We don't use them to track you across other websites.",
  },
  {
    heading: "Third parties",
    text: "A few trusted services help us run roundmates: Stripe handles premium payments (we never see your full card details) and Mapbox powers the map on Discover. These providers only receive the data they need to do their job.",
  },
  {
    heading: "Your rights",
    text: "You can view and edit your profile at any time from Settings, and you can ask us to delete your account and the data attached to it. Just get in touch and we'll sort it out.",
  },
  {
    heading: "Contact",
    text: "Questions about your data? Email us at <YOUR_GMAIL_ADDRESS> and we'll get back to you.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="flex justify-center px-6 py-10">
      <Card className="w-full max-w-2xl">
        <h1 className="text-3xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-sm text-ink-muted mb-6">
          What we collect, why, and what you can do about it.
        </p>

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
