import { ArrowDown, ArrowDownRight, ArrowUpRight, Github } from 'lucide-react'
import { profile } from '@/data/profile'
import { StationLabel } from '@/components/SectionHeading'

export default function Hero() {
  return <section id="home" className="hero" aria-labelledby="hero-title">
    <div className="launch-sky" aria-hidden="true">
      <i className="distant-moon" />
      <i className="horizon" />
    </div>
    <div className="page-container hero-intro">
      <StationLabel chapter="home" />
      <h1 id="hero-title" data-enter>{profile.name}</h1>
      <div className="hero-copy" data-enter>
        <p className="hero-role">{profile.focus}</p>
        <p>Hi, I’m {profile.alias}, a {profile.role} in {profile.location}.<br /> I build software that brings data and mathematics together.</p>
      </div>
      <div className="hero-actions" data-enter>
        <a className="button primary-button" href="#projects">Explore projects <ArrowDownRight size={17} aria-hidden="true" /></a>
        <a className="button secondary-button" href="#about">About me <ArrowUpRight size={16} aria-hidden="true" /></a>
        {profile.showResume && <a className="button secondary-button" href={profile.resume} target="_blank" rel="noreferrer">View résumé <ArrowUpRight size={16} aria-hidden="true" /></a>}
      </div>
    </div>
    <div className="page-container hero-bottom" data-enter>
      <a href="#about" className="scroll-cue"><span><ArrowDown size={16} aria-hidden="true" /></span> Scroll to discover</a>
      <a href={profile.github} target="_blank" rel="noreferrer" className="hero-github"><Github size={16} aria-hidden="true" /> GitHub <ArrowUpRight size={13} aria-hidden="true" /></a>
    </div>
  </section>
}
