import { useId, useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, Check, X } from 'lucide-react'
import type { Project } from '@/types/portfolio'
import { useMotionPreference } from '@/hooks/useMotionPreference'
import ProjectActions from './ProjectActions'
import ProjectVisual from './ProjectVisual'
import PipelineVisual from './PipelineVisual'
import { externalUrl } from './projectContent'

interface ProjectDetailsModalProps {
  project: Project
  projects: readonly Project[]
  onSwitch: (project: Project, trigger: HTMLButtonElement) => void
  number: number
  trigger: HTMLButtonElement
  onDismiss: () => void
  initialStageId?: string
  onStageChange: (id: string) => void
}

export default function ProjectDetailsModal({ project, projects, onSwitch, number, trigger, onDismiss, initialStageId, onStageChange }: ProjectDetailsModalProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const closing = useRef(false)
  const reducedMotion = useMotionPreference()
  const titleId = useId()
  const summaryId = useId()
  const documentation = externalUrl(project.detailsUrl)
  const hasVisual = Boolean((project.visualization === 'pipeline' && project.pipeline?.length) || project.image?.src)

  useLayoutEffect(() => {
    window.dispatchEvent(new Event('portfolio:dialog-open'))
    const element = dialog.current!
    const body = document.body
    const scroll = { x: window.scrollX, y: window.scrollY }
    const previousBodyStyle = body.style.cssText
    const gutter = innerWidth - document.documentElement.clientWidth
    const padding = parseFloat(getComputedStyle(body).paddingRight) || 0
    // Fixed positioning also locks background scrolling on mobile browsers.
    Object.assign(body.style, {
      position: 'fixed', top: `${-scroll.y}px`, left: `${-scroll.x}px`,
      width: '100%', overflow: 'hidden', paddingRight: `${padding + gutter}px`,
    })
    element.showModal()
    return () => {
      clearTimeout(closeTimer.current)
      if (element.open) element.close()
      body.style.cssText = previousBodyStyle
      window.scrollTo({ left: scroll.x, top: scroll.y, behavior: 'instant' })
      queueMicrotask(() => {
        if (document.querySelector('dialog[open]')) return
        if (trigger.isConnected) trigger.focus({ preventScroll: true })
        window.dispatchEvent(new Event('portfolio:dialog-close'))
      })
    }
  }, [trigger])

  useLayoutEffect(() => {
    if (reducedMotion && closing.current) dialog.current?.close()
  }, [reducedMotion])

  function requestClose() {
    const element = dialog.current
    if (!element?.open || closing.current) return
    closing.current = true
    if (reducedMotion) { element.close(); return }
    element.dataset.closing = 'true'
    // Animationend closes normally; this also handles interrupted animations.
    closeTimer.current = setTimeout(() => element.close(), 230)
  }

  function backdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return
    const bounds = event.currentTarget.getBoundingClientRect()
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) requestClose()
  }

  function cycleFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab') return
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter(element => element.tabIndex >= 0 && !element.closest('[inert], [hidden]') && element.getClientRects().length > 0)
    const first = controls[0], last = controls.at(-1)
    // Keep the boundary inside mission control instead of cycling through browser chrome.
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
  }

  return createPortal(<dialog className="project-dialog" ref={dialog} aria-labelledby={titleId} aria-describedby={summaryId}
    onKeyDown={cycleFocus}
    onCancel={event => { event.preventDefault(); requestClose() }}
    onClose={event => { if (!event.currentTarget.open) onDismiss() }} onClick={backdropClick}
    onAnimationEnd={event => { if (event.target === event.currentTarget && event.animationName === 'project-dialog-exit') event.currentTarget.close() }}>
    <div className="project-dialog-toolbar">
      <span><i className="dialog-pixel" aria-hidden="true" /> Mission control <span className="dialog-number">/ {String(number).padStart(2, '0')}</span></span>
      <button type="button" className="project-dialog-close" autoFocus onClick={requestClose} aria-label="Close project details"><span>Close</span><X size={20} aria-hidden="true" /></button>
    </div>
    {projects.length > 1 && <nav className="mission-worlds" aria-label="Switch project">
      {projects.map(item => <button type="button" key={item.id} aria-current={item.id === project.id ? 'true' : undefined}
        onClick={event => onSwitch(item, event.currentTarget)}>{item.title}</button>)}
    </nav>}
    <div className="project-dialog-body" key={project.id} tabIndex={0} role="region" aria-label="Mission details">
      <header className="project-case-header">
        <div className="project-meta"><span>{project.category}</span>{project.status && <span>{project.status}</span>}</div>
        <h2 id={titleId}>{project.title}</h2>
        <p id={summaryId} className="project-case-summary">{project.summary}</p>
        {(externalUrl(project.githubUrl) || externalUrl(project.demoUrl)) && <div className="project-actions"><ProjectActions project={project} /></div>}
      </header>
      {project.description && <section className="project-case-section"><h3>Overview</h3><p className="project-description">{project.description}</p></section>}
      {hasVisual && <section className="project-case-section"><h3>{project.visualization === 'pipeline' && project.pipeline?.length ? 'Architecture explorer' : 'Project preview'}</h3>
        {project.visualization === 'pipeline' && project.pipeline?.length
          ? <div className="project-visual"><PipelineVisual project={project} initialStageId={initialStageId} onStageChange={onStageChange} /></div>
          : <ProjectVisual project={project} number={number} />}
      </section>}
      {Boolean(project.story?.length) && <section className="project-case-section"><h3>Design notes</h3>
        <dl className="project-story">{project.story!.map((part, index) => <div key={part.label}>
          <dt><span className="story-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><span>{part.label}</span></dt>
          <dd>{part.text}</dd>
        </div>)}</dl>
      </section>}
      {Boolean(project.highlights?.length) && <section className="project-case-section"><h3>Technical highlights</h3>
        <ul className="project-highlights">{project.highlights!.map(highlight => <li key={highlight}><Check size={16} aria-hidden="true" />{highlight}</li>)}</ul>
      </section>}
      {Boolean(project.technologies?.length) && <section className="project-case-section"><h3>Technology stack</h3>
        <ul className="tech-list open-tech-list" aria-label="Full technology stack">{project.technologies!.map(technology => <li key={technology}>{technology}</li>)}</ul>
      </section>}
      {documentation && <section className="project-case-section"><h3>Resources</h3>
        <a className="text-link" href={documentation} target="_blank" rel="noopener noreferrer">Project documentation <ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
      </section>}
    </div>
  </dialog>, document.body)
}
