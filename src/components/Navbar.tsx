import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Cat, Menu, X } from 'lucide-react'
import { chapterNumber, chapters, type ChapterId } from '@/features/chapters/chapters'
import { profile } from '@/data/profile'

export default function Navbar({ active, companion, onToggle }: { active: ChapterId, companion: boolean, onToggle: () => void }) {
  const [open, setOpen] = useState(false)
  const header = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const index = chapters.findIndex(chapter => chapter.id === active)

  useEffect(() => {
    if (!open) return
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') { setOpen(false); toggle.current?.focus() }
    }
    function outside(event: PointerEvent) {
      if (!header.current?.contains(event.target as Node)) setOpen(false)
    }
    const wide = matchMedia('(min-width: 768px)')
    const close = () => setOpen(false)
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside)
    wide.addEventListener('change', close)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside)
      wide.removeEventListener('change', close)
    }
  }, [open])

  return <>
    <header className="site-header" ref={header}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
      <div className="page-container nav-inner">
        <a className="wordmark" href="#home" aria-label="Zaneth, Home" onClick={() => setOpen(false)}>
          <img className="brand-logo" src="/branding/logo-mark.png" width="103" height="150" alt="" /><strong>ZANETH</strong>
        </a>
        <nav className="desktop-nav" aria-label="Main navigation">
          {chapters.map(({ id, label }) => <a key={id} href={'#' + id} aria-current={active === id ? 'location' : undefined}>{label}</a>)}
        </nav>
        <span className="nav-mobile-progress" aria-hidden="true">{chapterNumber(index)} / {chapterNumber(chapters.length - 1)}</span>
        <button type="button" className="orbit-switch" aria-pressed={companion} onClick={onToggle}
          aria-label="Orbit the cat" title={companion ? 'Hide Orbit the cat' : 'Show Orbit the cat'}>
          <Cat size={18} aria-hidden="true" /><span>Orbit</span><i aria-hidden="true" />
        </button>
        <button ref={toggle} className="menu-toggle icon-button" type="button" aria-expanded={open}
          aria-controls="mobile-navigation" aria-label={open ? 'Close navigation' : 'Open navigation'}
          onClick={() => setOpen(value => !value)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
      <nav id="mobile-navigation" className="mobile-nav" aria-label="Mobile navigation" hidden={!open}>
        {chapters.map(({ id, label }) => <a key={id} href={'#' + id} aria-current={active === id ? 'location' : undefined}
          onClick={() => setOpen(false)}>{label}<ArrowUpRight size={16} aria-hidden="true" /></a>)}
        {profile.showResume && <a href={profile.resume} target="_blank" rel="noreferrer">View résumé <ArrowUpRight size={16} aria-hidden="true" /></a>}
      </nav>
    </header>
    <nav className="chapter-rail" aria-label="Chapter progress">
      {chapters.map(({ id, label }, chapterIndex) => <a key={id} href={'#' + id}
        aria-label={chapterNumber(chapterIndex) + ' ' + label} aria-current={active === id ? 'location' : undefined}>
        <span>{chapterNumber(chapterIndex)}</span><i aria-hidden="true" />
      </a>)}
    </nav>
  </>
}
