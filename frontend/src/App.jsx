import Nav from './components/Nav'
import Hero from './components/Hero'
import LiveGames from './components/LiveGames'
import './App.css'

// The landing page. More sections (features, how-it-works, CTA, footer)
// will be added below as we build them.
function App() {
  return (
    <>
      <Nav />
      <Hero />
      <LiveGames />
    </>
  )
}

export default App
