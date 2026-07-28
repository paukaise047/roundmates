import { Link } from "react-router-dom";
import heroPhoto from "../../assets/hero.png";

export default function Banner() {
  // Background photo with a dark gradient layered on top so the white text stays
  // readable. Kept as an inline style because a gradient-over-image background is
  // hard to express as Tailwind utility classes. The green-dark color is a
  // fallback shown if the image ever fails to load.
  const background = {
    backgroundColor: "var(--color-green-dark)",
    backgroundImage: `linear-gradient(90deg, rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.1)), url(${heroPhoto})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  };

  return (
    <section className="h-100 flex items-center text-white" style={background}>
      <div className="max-w-content w-full mx-auto px-6">
        <h1 className="text-4xl sm:text-[52px] font-bold leading-[1.08] tracking-[-1px] mb-4">
          a great game
          <br />
          always needs <span className="text-mint">four</span>
        </h1>
        <p className="text-[17px] mb-6 opacity-90">
          Free matchmaking, join a game anytime and have fun.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/login"
            className="text-[15px] font-medium py-2.75 px-5 rounded-lg bg-green text-white hover:bg-green-dark"
          >
            Get started
          </Link>
          <a
            href="#how-it-works"
            className="text-[15px] font-medium py-2.75 px-5 rounded-lg bg-white/12 text-white border border-white/40 hover:bg-white/22"
          >
            How it works ›
          </a>
        </div>
      </div>
    </section>
  );
}
