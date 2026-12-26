import { useState } from 'react'
import OrbitCat from '@/features/companion/OrbitCat'
import Navbar from '@/components/Navbar'
import { chapters } from '@/features/chapters/chapters'
import { useChapterNavigation } from '@/features/chapters/useChapterNavigation'
import CosmicBackground from '@/features/cosmic/CosmicBackground'
import CometCursor from '@/features/cursor/CometCursor'
import Hero from '@/sections/Hero'
import About from '@/sections/About'
import Skills from '@/sections/Skills'
import Projects from '@/sections/Projects'
import Contact from '@/sections/Contact'

const stations = { home: Hero, about: About, skills: Skills, projects: Projects, contact: Contact }

export default function App() {
  const { chapter, motion } = useChapterNavigation()
  const [companion, setCompanion] = useState(() => {
    try { return localStorage.getItem('zaneth-orbit') !== 'off' } catch { return true }
  })
  function toggleCompanion() {
    setCompanion(!companion)
    try { localStorage.setItem('zaneth-orbit', companion ? 'off' : 'on') } catch { /* Session only */ }
  }

  return (
    <div className="portfolio" data-chapter={chapter}>
      <a className="skip-link" href="#main">Skip to content</a>
      <CosmicBackground motion={motion} />
      <Navbar active={chapter} companion={companion} onToggle={toggleCompanion} />
      {companion && <OrbitCat />}
      <CometCursor />
      <main id="main" tabIndex={-1}>
        {chapters.map(({ id }) => {
          const Station = stations[id]
          return <Station key={id} />
        })}
      </main>
    </div>
  )
}
