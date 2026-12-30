import { createPortal } from 'react-dom'
import { ArrowUpRight, Check, X } from 'lucide-react'
import { useDetailsDialog } from '@/components/useDetailsDialog'
import type { Project } from '@/types/portfolio'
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
  const { dialogProps, titleId, descriptionId, requestClose } = useDetailsDialog(trigger, onDismiss, 'project-dialog-exit')
  const documentation = externalUrl(project.detailsUrl)
  const hasVisual = Boolean((project.visualization === 'pipeline' && project.pipeline?.length) || project.image?.src)

  return createPortal(<dialog className="project-dialog" {...dialogProps}>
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
        <p id={descriptionId} className="project-case-summary">{project.summary}</p>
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
