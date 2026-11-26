import { useLayoutEffect } from 'react'
import Navbar from '@/components/Navbar'
import { chapters } from '@/features/chapters/chapters'
import { useChapterNavigation } from '@/features/chapters/useChapterNavigation'
import CosmicBackground from '@/features/cosmic/CosmicBackground'
import CometCursor from '@/features/cursor/CometCursor'
import { useMotionPreference } from '@/hooks/useMotionPreference'
import Hero from '@/sections/Hero'
import About from '@/sections/About'
import Skills from '@/sections/Skills'
import Projects from '@/sections/Projects'
import Contact from '@/sections/Contact'

const stations = { home: Hero, about: About, skills: Skills, projects: Projects, contact: Contact }

export default function App() {
  const chapter = useChapterNavigation()
  const reduced = useMotionPreference()
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full'
  }, [reduced])

  return (
    <div className="portfolio" data-chapter={chapter}>
      <a className="skip-link" href="#main">Skip to content</a>
      <CosmicBackground chapter={chapter} />
      <Navbar active={chapter} />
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
