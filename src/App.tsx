import { useEffect } from 'react'
import Navbar from '@/components/Navbar'
import { chapters } from '@/features/chapters/chapters'
import { useChapterNavigation } from '@/features/chapters/useChapterNavigation'
import OrbitCat from '@/features/companion/OrbitCat'
import CosmicBackground from '@/features/cosmic/CosmicBackground'
import CometCursor from '@/features/cursor/CometCursor'
import { installMouseControls } from '@/features/cursor/mouseControls'
import Hero from '@/sections/Hero'
import About from '@/sections/About'
import Skills from '@/sections/Skills'
import Projects from '@/sections/Projects'
import Contact from '@/sections/Contact'

const stations = { home: Hero, about: About, skills: Skills, projects: Projects, contact: Contact }

export default function App() {
  useEffect(installMouseControls, [])
  const { chapter, motion } = useChapterNavigation()

  return (
    <div className="portfolio" data-chapter={chapter}>
      <a className="skip-link" href="#main">Skip to content</a>
      <CosmicBackground motion={motion} />
      <Navbar active={chapter} />
      <OrbitCat />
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
