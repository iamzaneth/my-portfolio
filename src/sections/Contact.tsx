import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ArrowUpRight, Check, Copy, Facebook, FileText, Github, Mail, MapPin, Phone } from 'lucide-react'
import ChapterBody from '@/features/chapters/ChapterBody'
import SectionHeading from '@/components/SectionHeading'
import { profile } from '@/data/profile'
import logoMark from '@/assets/logo-mark.webp'

export default function Contact() {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const copyAttempt = useRef(0)
  useEffect(() => () => {
    copyAttempt.current++
    clearTimeout(timer.current)
  }, [])

  async function copyEmail() {
    const attempt = ++copyAttempt.current
    clearTimeout(timer.current)
    let status: 'copied' | 'failed' = 'copied'
    try {
      await navigator.clipboard.writeText(profile.email)
    } catch { status = 'failed' }
    if (attempt !== copyAttempt.current) return
    setCopyStatus(status)
    if (status === 'copied') timer.current = setTimeout(() => setCopyStatus('idle'), 2500)
  }

  return <section id="contact" aria-labelledby="contact-title" className="contact-section">
    <ChapterBody>
      <div className="contact-composition">
        <svg className="contact-rings" viewBox="0 0 720 540" fill="none" aria-hidden="true" data-enter>
          <circle cx="360" cy="271" r="208" /><circle cx="360" cy="271" r="241" strokeDasharray="2 8" />
          <circle cx="360" cy="271" r="264" strokeOpacity=".45" />
          <path d="M360 0v26m0 491v23M84 271h27m498 0h27M177 88l17 17m330 330 17 17M177 454l17-17m332-332 17-17" strokeOpacity=".85" />
        </svg>
        <div className="contact-symbol" data-enter><Mail size={25} strokeWidth={1.5} aria-hidden="true" /></div>
        <SectionHeading chapter="contact">Let’s establish <span>a connection.</span></SectionHeading>
        <p className="contact-description" data-enter>Have an interesting problem, an opportunity, or a shared curiosity? I’d love to hear about it.</p>
        <div className="contact-email-row" data-enter>
          <a href={'mailto:' + profile.email}>{profile.email}<ArrowUpRight size={17} aria-hidden="true" /></a>
          <button type="button" className="icon-button copy-email" onClick={copyEmail} aria-label="Copy email address">
            {copyStatus === 'copied' ? <Check size={17} /> : <Copy size={17} />}
          </button>
          <span role="status" className="copy-status">{copyStatus === 'copied' ? 'Copied!' : copyStatus === 'failed' ? 'Please use the email link.' : ''}</span>
        </div>
        <div className="contact-links" data-enter>
          <a href={profile.github} target="_blank" rel="noreferrer"><Github size={17} aria-hidden="true" /> GitHub</a>
          <a href={profile.facebook} target="_blank" rel="noreferrer"><Facebook size={17} aria-hidden="true" /> Facebook</a>
          <a href={profile.phoneHref}><Phone size={16} aria-hidden="true" /> {profile.phone}</a>
          {profile.showResume && <a href={profile.resume} target="_blank" rel="noreferrer"><FileText size={17} aria-hidden="true" /> Résumé</a>}
        </div>
        <div className="contact-meta" data-enter>
          <p><MapPin size={15} aria-hidden="true" /> {profile.location}</p>
          <p><i className="status-dot" aria-hidden="true" /> Open to opportunities</p>
        </div>
      </div>
      <footer className="footer">
        <a className="footer-brand" href="#home" aria-label="Zaneth, Home">
          <img className="brand-logo" src={logoMark} width="103" height="150" alt="" />ZANETH
        </a>
        <span>© {new Date().getFullYear()} {profile.name}</span>
        <a className="back-top text-link" href="#home">Back to Home <ArrowUp size={16} aria-hidden="true" /></a>
      </footer>
    </ChapterBody>
  </section>
}
