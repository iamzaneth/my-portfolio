import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, X } from 'lucide-react'
import { skills } from '@/data/skills'
import { projects } from '@/data/projects'
import { technologyDescriptions } from '@/data/technologyDescriptions'
import { useMotionPreference } from '@/hooks/useMotionPreference'
import { skillIcons } from './skillIcons'
import SkillDisclosure from './SkillDisclosure'

type Skill = (typeof skills)[number]
export default function SkillDetailsModal({ skill, trigger, onDismiss }: { skill: Skill; trigger: HTMLButtonElement; onDismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const closing = useRef(false)
  const reduced = useMotionPreference(), title = useId(), description = useId()
  const Icon = skillIcons[skill.icon]
  const [technology, setTechnology] = useState<string | null>(null)
  const associated = technology ? projects.filter(project => project.technologies?.includes(technology)) : []

  useLayoutEffect(() => {
    window.dispatchEvent(new Event('portfolio:dialog-open'))
    const element = dialog.current!, body = document.body, previous = body.style.cssText
    const position = { x: scrollX, y: scrollY }, gutter = innerWidth - document.documentElement.clientWidth
    Object.assign(body.style, { position: 'fixed', top: `${-position.y}px`, left: `${-position.x}px`, width: '100%', overflow: 'hidden', paddingRight: `${(parseFloat(getComputedStyle(body).paddingRight) || 0) + gutter}px` })
    element.showModal()
    return () => {
      clearTimeout(timer.current)
      if (element.open) element.close()
      body.style.cssText = previous
      window.scrollTo({ left: position.x, top: position.y, behavior: 'instant' })
      queueMicrotask(() => {
        if (document.querySelector('dialog[open]')) return
        if (trigger.isConnected) trigger.focus({ preventScroll: true })
        window.dispatchEvent(new Event('portfolio:dialog-close'))
      })
    }
  }, [trigger])

  function close() {
    if (!dialog.current?.open || closing.current) return
    closing.current = true
    if (reduced) { dialog.current.close(); return }
    dialog.current.dataset.closing = 'true'
    timer.current = setTimeout(() => dialog.current?.close(), 220)
  }
  function backdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return
    const r = event.currentTarget.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close()
  }
  function focus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab') return
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), summary, a[href], [tabindex="0"]')).filter(el => el.getClientRects().length > 0)
    const first = controls[0], last = controls.at(-1)
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
  }
  function followProject(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const hash = event.currentTarget.hash
    onDismiss()
    requestAnimationFrame(() => window.dispatchEvent(new CustomEvent('portfolio:follow-link', { detail: hash })))
  }
  return createPortal(<dialog ref={dialog} className="skill-dialog" aria-labelledby={title} aria-describedby={description} onKeyDown={focus} onClick={backdrop} onCancel={event => { event.preventDefault(); close() }} onClose={event => { if (!event.currentTarget.open) onDismiss() }}>
    <div className="skill-dialog-toolbar"><span>TOOLKIT / DISCIPLINE {skill.number}</span><button type="button" autoFocus onClick={close} aria-label="Close toolkit details">Close <X size={18} aria-hidden="true" /></button></div>
    <div className="skill-dialog-body" tabIndex={0} role="region" aria-label={`${skill.title} details`}>
      <div className="skill-dialog-identity"><span className="capability-icon"><Icon size={30} strokeWidth={1.4} aria-hidden="true" /></span><span>{skill.focus === 'core' ? 'Core focus' : 'Supporting discipline'}</span></div>
      <h2 id={title}>{skill.title}</h2><p id={description} className="skill-description">{skill.description}</p>
      <SkillDisclosure title={skill.title} practice={skill.practice}>
        <h3>Connected technologies</h3>
        <ul className="skill-technologies">{skill.technologies.map(item => <li key={item}>
          <button type="button" aria-pressed={technology === item} onClick={() => setTechnology(item)}>{item}</button>
        </li>)}</ul>
        {technology && <div className="skill-technology-detail" aria-live="polite">
          <p><strong>{technology}</strong> · {technologyDescriptions[technology] ?? skill.practice}</p>
          {associated.map(project => <a key={project.id} className="text-link" href={'#' + project.slug} onClick={followProject}>
            Explore {project.title} <ArrowUpRight size={15} aria-hidden="true" />
          </a>)}
        </div>}
      </SkillDisclosure>
    </div>
  </dialog>, document.body)
}
