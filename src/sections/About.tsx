import { ArrowDownRight, ScanLine } from 'lucide-react'
import ChapterBody from '@/features/chapters/ChapterBody'
import SectionHeading from '@/components/SectionHeading'
import IdentityCard3D from '@/features/identity/IdentityCard3D'
import { profile } from '@/data/profile'

export default function About() {
  return (
    <section id="about" className="about-section" aria-labelledby="about-title">
      <ChapterBody>
        <SectionHeading chapter="about">Grounded in curiosity. <span>Looking beyond.</span></SectionHeading>
        <div className="identity-composition">
          <svg className="scanner-connectors" viewBox="0 0 1100 410" preserveAspectRatio="none" fill="none" aria-hidden="true" data-enter>
            <path d="M420 125H352l-45-48H270m410 48h68l45-48h35M420 282H352l-45 52H250m430-52h68l45 52h57" />
            <circle cx="270" cy="77" r="3" /><circle cx="828" cy="77" r="3" /><circle cx="250" cy="334" r="3" /><circle cx="850" cy="334" r="3" />
          </svg>
          <div className="identity-reveal" data-enter>
            <svg className="scanner-rings" viewBox="0 0 430 470" fill="none" aria-hidden="true" data-enter>
              <circle cx="215" cy="232" r="201" strokeDasharray="2 6" />
              <circle cx="215" cy="232" r="179" strokeOpacity=".5" />
              <path d="M14 232a201 201 0 0 1 37-116m366 116a202 202 0 0 1-38 119M215 20v26m0 376v26M4 232h23m376 0h23" />
              <path d="M42 398h14m-7-7v14m339-322h14m-7-7v14" strokeOpacity=".8" />
            </svg>
            <IdentityCard3D />
            <p className="identity-guidance"><ScanLine size={14} aria-hidden="true" /> <span className="flip-mouse">Click</span><span className="flip-touch">Tap</span> to flip</p>
          </div>
          <div className="identity-log profile-note" data-enter><h3>Personal log</h3>
            <p>I’m Phuc, drawn to where data, mathematics, and software meet. I enjoy following raw data until it becomes something useful.</p>
          </div>
          <div className="identity-education profile-note" data-enter><h3>Education</h3>
            <p><strong>{profile.role}</strong><br />{profile.university}</p>
          </div>
          <div className="identity-focus profile-note" data-enter><h3>Specialization</h3>
            <p><strong>{profile.focus}</strong><br />Reliable pipelines, clear visualizations, and intelligent systems, grounded in data analysis.</p>
          </div>
          <div className="identity-mission profile-note" data-enter><h3>Current mission</h3>
            <p>Building with Python, SQL, and streaming technologies while exploring machine learning and applied mathematics.</p>
          </div>
        </div>
        <div className="identity-footer" data-enter>
          <p>{profile.approach}</p>
          <a className="text-link" href="#skills">Explore my toolkit <ArrowDownRight size={17} aria-hidden="true" /></a>
        </div>
      </ChapterBody>
    </section>
  )
}
