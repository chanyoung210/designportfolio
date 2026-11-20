import { lazy, Suspense, useState } from 'react'
import { GlitterBackground } from './components/Hero/GlitterBackground.jsx'
import { Hero } from './components/Hero/Hero.jsx'
import { Nav } from './components/Nav/Nav.jsx'
import { About } from './components/About/About.jsx'
import { FocusList } from './components/FocusList/FocusList.jsx'
import { Portfolio } from './components/Portfolio/Portfolio.jsx'
import { Review } from './components/Review/Review.jsx'
import { Goal } from './components/Goal/Goal.jsx'
import { Footer } from './components/Footer/Footer.jsx'

// Year-end letter popup: its own chunk, loaded only for visitors who haven't opened it yet.
const LetterPopup = lazy(() =>
  import('./components/LetterPopup/LetterPopup.jsx').then((m) => ({ default: m.LetterPopup }))
)
const LETTER_KEY = 'letter-popup-2026'
const letterSeen = () => {
  try {
    return localStorage.getItem(LETTER_KEY) === '1'
  } catch {
    return false
  }
}

export default function App() {
  const [introDone, setIntroDone] = useState(false)

  return (
    <div data-testid="app-placeholder">
      <GlitterBackground />
      <Nav />
      <Hero onIntroDone={() => setIntroDone(true)} />
      <About />
      <FocusList />
      <Portfolio />
      <Review />
      <Goal />
      <Footer />
      {introDone && !letterSeen() && (
        <Suspense fallback={null}>
          <LetterPopup storageKey={LETTER_KEY} />
        </Suspense>
      )}
    </div>
  )
}
