import './Hero.css'

// Hero banner. The background is currently a dark gradient PLACEHOLDER.
// TODO: replace with the real sports photo exported from Figma
// (set it as background-image on .hero in Hero.css) once it's available.
function Hero() {
  return (
    <section className="hero">
      <div className="hero-inner">
        <h1 className="hero-title">
          a great game
          <br />
          always needs <span className="hero-highlight">four</span>
        </h1>
        <p className="hero-sub">
          Free matchmaking, filter by ELO and have fun.
        </p>
        <div className="hero-actions">
          <a href="#" className="hero-btn hero-btn-primary">Get started</a>
          <a href="#" className="hero-btn hero-btn-ghost">How it works ›</a>
        </div>
      </div>
    </section>
  )
}

export default Hero
