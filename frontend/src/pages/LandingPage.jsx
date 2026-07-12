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

// Dummy profile photos for the showcase mocks — placeholder portraits from
// randomuser.me (just image URLs). Avatar falls back to the initials circle if
// they fail to load. `mia` is reused below: Mia R. is both a player and the host.
const mia = "https://randomuser.me/api/portraits/women/68.jpg";

// Mock game card for the Matchmaking section. 3 of 4 players → "1 slot open".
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

// Players for the mock result cards in "Track your progress". Illustrative only.
// `id` is the avatar key; `name` shows in the roster line. Reused in each round below.
const you = { id: "you", initials: "MB", color: "#4a90c4", src: "https://randomuser.me/api/portraits/men/75.jpg", name: "Michael B." };
const partner = { id: "partner", initials: "MR", color: "#3d8c73", src: mia, name: "Mia R." };
const timK = { id: "timK", initials: "TK", color: "#c47f3d", src: "https://randomuser.me/api/portraits/men/32.jpg", name: "Tim K." };
const benK = { id: "benK", initials: "BK", color: "#8a5cc4", src: "https://randomuser.me/api/portraits/men/54.jpg", name: "Ben K." };
// Past match, same shape as toResultProps in GamesPage: your team on the left,
// per-round ELO sums to the total.
const wonMatch = {
  place: "Englischer Garten",
  datetime: "Mon, 6 May · 18:30",
  players: [you, partner, timK, benK],
  wins: 2,
  losses: 1,
  eloDelta: 9,
  rounds: [
    { number: 1, leftScore: 23, rightScore: 22, leftTeam: [you, partner], rightTeam: [timK, benK], eloDelta: 10, result: "win" },
    { number: 2, leftScore: 16, rightScore: 21, leftTeam: [you, partner], rightTeam: [timK, benK], eloDelta: -9, result: "loss" },
    { number: 3, leftScore: 21, rightScore: 18, leftTeam: [you, partner], rightTeam: [timK, benK], eloDelta: 8, result: "win" },
  ],
};

export default function LandingPage() {
  // Landing is a fresh start: drop any leftover "join"/"host" intent so a plain
  // "Get started" / "Log in" doesn't pop a game modal on Discover after login.
  // LiveGames only sets an intent on click and navigates away at once, so this
  // mount-time clear never clobbers a just-set one.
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
        {/* Matchmaking mock is just a GameCard with this data. */}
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
        <div className="flex flex-col sm:flex-row gap-4">
          {/* expandable={false}: no toggle, rounds always shown. */}
          <ResultCard {...wonMatch} expandable={false} />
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
