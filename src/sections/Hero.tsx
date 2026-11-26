import { ArrowDown, ArrowDownRight, ArrowUpRight, Github } from 'lucide-react'
import { profile } from '@/data/profile'
import { AstronautCat } from '@/features/mascot/AstronautCat'
import { StationLabel } from '@/components/SectionHeading'
import { allowFullMotion, useMotionPreference, useSystemReducedMotion } from '@/hooks/useMotionPreference'

export default function Hero() {
  const systemReduced = useSystemReducedMotion()
  const reduced = useMotionPreference()
  return <section id="home" className="hero" aria-labelledby="hero-title">
    <div className="page-container hero-grid">
      <div className="hero-text">
        <StationLabel chapter="home" />
        <h1 id="hero-title" data-enter>Engineering<br /><span>beyond boundaries.</span></h1>
        <div className="hero-copy" data-enter>
          <p className="hero-role">{profile.focus}</p>
          <p>I’m {profile.name}, also known as {profile.alias}. I build at the intersection of data, mathematics, and software.</p>
          <p className="hero-student">{profile.role} · {profile.location}</p>
        </div>
        <div className="hero-actions" data-enter>
          <a className="button primary-button" href="#projects">Explore projects <ArrowDownRight size={17} aria-hidden="true" /></a>
          <a className="button secondary-button" href="#about">About me <ArrowUpRight size={16} aria-hidden="true" /></a>
          {profile.showResume && <a className="button secondary-button" href={profile.resume} target="_blank" rel="noreferrer">View résumé <ArrowUpRight size={16} aria-hidden="true" /></a>}
        </div>
      </div>
      <figure className="hero-visual">
        <svg viewBox="0 0 560 530" fill="none" aria-hidden="true" className="launch-orbits" data-enter>
          <defs>
            <linearGradient id="launch-orbit-ink" x1="20" y1="120" x2="500" y2="460" gradientUnits="userSpaceOnUse">
              <stop stopColor="#a0c5ff" stopOpacity=".12" /><stop offset=".46" stopColor="#a8b4ff" stopOpacity=".6" />
              <stop offset="1" stopColor="#a78bfa" stopOpacity=".15" />
            </linearGradient>
          </defs>
          <circle cx="280" cy="260" r="199" stroke="#8297ee" strokeOpacity=".16" strokeDasharray="2 8" />
          <circle cx="280" cy="260" r="158" stroke="#8297ee" strokeOpacity=".15" />
          <ellipse cx="280" cy="266" rx="259" ry="103" transform="rotate(-23 280 266)" stroke="url(#launch-orbit-ink)" />
          <ellipse cx="280" cy="275" rx="232" ry="82" transform="rotate(23 280 275)" stroke="#a78bfa" strokeOpacity=".28" />
          <path d="M280 48v19m0 390v19M68 260h18m388 0h18M128 107l12 12m279 282 12 12M132 414l11-11m275-284 12-12" stroke="#9aabf2" strokeOpacity=".55" />
          <path d="M72 163v18m-9-9h18M445 109v30m-15-15h30M479 345v18m-9-9h18M131 383v16m-8-8h16" stroke="#c8d6ff" strokeOpacity=".8" />
          <g fill="#d5dcff"><circle cx="445" cy="124" r="2.6" /><circle cx="72" cy="172" r="2" /><circle cx="123" cy="259" r="3" /><circle cx="473" cy="231" r="3.8" /><circle cx="280" cy="459" r="2.7" /><circle cx="406" cy="320" r="1.8" /><circle cx="167" cy="124" r="1.6" /></g>
        </svg>
        <AstronautCat />
        <figcaption>Astronaut Zaneth</figcaption>
      </figure>
    </div>
    <div className="page-container hero-bottom" data-enter>
      <a href="#about" className="scroll-cue"><span><ArrowDown size={16} aria-hidden="true" /></span> Scroll to discover</a>
      {systemReduced && <button type="button" className="motion-choice" onClick={() => allowFullMotion(reduced)}>
        {reduced ? 'Enable motion' : 'Use reduced motion'}
      </button>}
      <a href={profile.github} target="_blank" rel="noreferrer" className="hero-github"><Github size={16} aria-hidden="true" /> GitHub <ArrowUpRight size={13} aria-hidden="true" /></a>
    </div>
  </section>
}
