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

// Players for the two mock result cards in the "Track your progress" section.
// Illustrative only — fixed ids/photos, not real users. `id` is used as the
// avatar key; `name` shows in the roster line. The same objects are reused in
// each round's teams below.
const you = { id: "you", initials: "JB", color: "#4a90c4", src: "https://randomuser.me/api/portraits/men/75.jpg", name: "Joshua B." };
const partner = { id: "partner", initials: "MR", color: "#3d8c73", src: mia, name: "Mia R." };
const timK = { id: "timK", initials: "TK", color: "#c47f3d", src: "https://randomuser.me/api/portraits/men/32.jpg", name: "Tim K." };
const benK = { id: "benK", initials: "BK", color: "#8a5cc4", src: "https://randomuser.me/api/portraits/men/54.jpg", name: "Ben K." };
const leaR = { id: "leaR", initials: "LR", color: "#3d8c73", src: "https://randomuser.me/api/portraits/women/12.jpg", name: "Lea R." };
const claraJ = { id: "claraJ", initials: "CJ", color: "#c47f3d", src: "https://randomuser.me/api/portraits/women/28.jpg", name: "Clara J." };

// Two past matches for the "Track your progress" section. Same shape as
// toResultProps in GamesPage: your team is always on the left, and per-round
// ELO sums to the total. One overall win, one overall loss.
const wonMatch = {
  place: "Englischer Garten",
  datetime: "Mon, 6 May · 18:30",
  players: [you, partner, timK, benK],
  wins: 2,
  losses: 0,
  eloDelta: 18,
  rounds: [
    { number: 1, leftScore: 21, rightScore: 14, leftTeam: [you, partner], rightTeam: [timK, benK], eloDelta: 10, result: "win" },
    { number: 2, leftScore: 21, rightScore: 18, leftTeam: [you, partner], rightTeam: [timK, benK], eloDelta: 8, result: "win" },
  ],
};

const lostMatch = {
  place: "Nymphenburger Park",
  datetime: "Sat, 3 May · 16:00",
  players: [you, partner, leaR, claraJ],
  wins: 1,
  losses: 2,
  eloDelta: -12,
  rounds: [
    { number: 1, leftScore: 15, rightScore: 21, leftTeam: [you, partner], rightTeam: [leaR, claraJ], eloDelta: -9, result: "loss" },
    { number: 2, leftScore: 21, rightScore: 17, leftTeam: [you, partner], rightTeam: [leaR, claraJ], eloDelta: 8, result: "win" },
    { number: 3, leftScore: 19, rightScore: 21, leftTeam: [you, partner], rightTeam: [leaR, claraJ], eloDelta: -11, result: "loss" },
  ],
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
        <div className="flex flex-col sm:flex-row gap-4">
          {/* expandable={false}: no toggle, rounds always shown (static showcase). */}
          <ResultCard {...wonMatch} expandable={false} />
          <ResultCard {...lostMatch} expandable={false} />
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
