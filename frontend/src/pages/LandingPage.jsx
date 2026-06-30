import { useEffect } from "react";
import Banner from "../components/landing/Banner";
import LiveGames from "../components/landing/LiveGames";
import Feature from "../components/landing/Feature";
import GameCard from "../components/landing/GameCard";
import HostGameCard from "../components/landing/HostGameCard";
import ResultCard from "../components/games/ResultCard";
import FriendRequests from "../components/friends/FriendRequests";
import HowItWorks from "../components/landing/HowItWorks";
import CtaSection from "../components/landing/CtaSection";
import { clearPendingAction } from "../lib/pendingAction";

// Dummy profile photos for the showcase mocks. These are free placeholder
// portraits from randomuser.me (just image URLs, not an npm package). The Avatar
// component falls back to the coloured initials circle if any of them fail to
// load, so the showcases still look fine offline. `mia` is reused below because
// the same person (Mia R.) is both a player and the host of the demo game.
const mia = "https://randomuser.me/api/portraits/women/68.jpg";

// Data for the mock game card shown in the Matchmaking feature section.
// 3 players out of 4 total → the card shows "1 slot open".
const matchmakingGame = {
  title: "Alte Pinakothek",
  time: "Today · 17:00 · 1.2 km",
  eloRange: "950–1250",
  total: 4,
  players: [
    { initials: "MR", color: "#3d8c73", src: mia },
    {
      initials: "TS",
      color: "#c47f3d",
      src: "https://randomuser.me/api/portraits/men/41.jpg",
    },
    {
      initials: "JB",
      color: "#4a90c4",
      src: "https://randomuser.me/api/portraits/men/75.jpg",
    },
  ],
  bringing: "Mia is bringing the set",
  host: { initials: "MR", name: "Mia R.", src: mia },
};

// Two past matches for the "Track your progress" section: one win, one loss.
const wonMatch = {
  place: "Englischer Garten",
  datetime: "Mon, 6 May · 18:30",
  scoreA: 21,
  scoreB: 14,
  result: "win",
  opponents: [
    {
      initials: "TK",
      color: "#3d8c73",
      src: "https://randomuser.me/api/portraits/men/32.jpg",
    },
    {
      initials: "BK",
      color: "#c47f3d",
      src: "https://randomuser.me/api/portraits/men/54.jpg",
    },
  ],
  names: "Tim K., Ben K.",
  eloDelta: "+18 ELO",
};

const lostMatch = {
  place: "Nymphenburger Park",
  datetime: "Sat, 3 May · 16:00",
  scoreA: 12,
  scoreB: 21,
  result: "loss",
  opponents: [
    {
      initials: "LR",
      color: "#4a90c4",
      src: "https://randomuser.me/api/portraits/women/12.jpg",
    },
    {
      initials: "CJ",
      color: "#8a5cc4",
      src: "https://randomuser.me/api/portraits/women/28.jpg",
    },
  ],
  names: "Lea R., Clara J.",
  eloDelta: "−12 ELO",
};

export default function LandingPage() {
  // Landing is a fresh start: drop any leftover "join"/"host" intent so a plain
  // "Get started" / "Log in" doesn't pop a game modal on Discover after login.
  // LiveGames sets a new intent only on click and navigates away immediately,
  // so this mount-time clear never clobbers a just-set one.
  useEffect(() => {
    clearPendingAction();
  }, []);

  return (
    <main>
      <Banner />
      <LiveGames />

      <Feature
        eyebrow="Matchmaking"
        title={"Find the right game,\nnot just any game."}
        description="Join roundnet games in your city without the hassle of messy group chats. See exactly who's playing and who's bringing the set. No endless texting, no wasted trips."
      >
        {/* The Matchmaking mock card is just a GameCard with this data. */}
        <div className="w-full max-w-sm">
          <GameCard {...matchmakingGame} />
        </div>
      </Feature>

      <Feature
        reverse
        band
        eyebrow="Host a Game"
        title={"Set your terms.\nLet players come to you."}
        description="Create a game in under 30 seconds. Pick a spot on the map and either test your limits against players within your elo range or just play casually."
      >
        <HostGameCard />
      </Feature>

      <Feature
        eyebrow="ELO & Rankings"
        title={"Track your progress.\nProve your skill."}
        description="When hosting or joining a game, choose between Casual and ELO mode. ELO tracks your skill level. Every ELO match updates your rating automatically. Win against stronger players and climb faster."
      >
        <div className="flex gap-4">
          <ResultCard {...wonMatch} />
          <ResultCard {...lostMatch} />
        </div>
      </Feature>

      <Feature
        reverse
        band
        eyebrow="Community"
        title={"Build your crew.\nGrow the scene."}
        description="Friend lists, premium players, and a shared love for the game make roundmates a community you can trust."
      >
        <FriendRequests />
      </Feature>

      <HowItWorks />
      <CtaSection />
    </main>
  );
}
