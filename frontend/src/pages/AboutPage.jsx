import Card from "../components/ui/Card";

// Static "About" copy. One array so the markup below stays short — same
// pattern as FAQPage and TermsAndServicesPage.
const sections = [
  {
    heading: "What is roundmates?",
    text: "roundmates is a social app for finding people to play with. Host a game, join one nearby, and turn a spare evening into a full table. Whether it's a board game night, a five-a-side match, or a quick round of darts, roundmates helps you find the players.",
  },
  {
    heading: "Casual or competitive — your call",
    text: "Every game runs in one of two modes. Casual games are just for fun and don't affect your rating. Competitive games use an ELO rating that goes up when you win and down when you lose, so you always have a fair match and something to climb towards.",
  },
  {
    heading: "Friends and leaderboards",
    text: "Add the people you enjoy playing with as friends, keep track of who you've beaten, and see where you stand on the leaderboard. It's the friendly rivalry of a local club, without needing everyone in the same room to organise it.",
  },
  {
    heading: "Free and premium",
    text: "You can use roundmates for free and host up to 3 games a month. Premium removes the hosting limit for players who run games regularly. Either way, joining games is always unlimited.",
  },
  {
    heading: "Who's behind it",
    text: "roundmates is a student project built by Team 54 for the SEBA Master course at the Technical University of Munich. It's a learning project first, so expect rough edges — and feel free to tell us about them.",
  },
];

export default function AboutPage() {
  return (
    <div className="flex justify-center px-6 py-10">
      <Card className="w-full max-w-2xl">
        <h1 className="text-3xl font-bold mb-2">About roundmates</h1>
        <p className="text-sm text-ink-muted mb-6">
          Find players, host games, and keep score — the friendly way.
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
