import { useId } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { Project } from '@/types/portfolio'
import ProjectVisual from './ProjectVisual'
import ProjectActions from './ProjectActions'
import { hasProjectDetails } from './projectContent'

interface ProjectCardProps {
  project: Project
  number: number
  filtered: boolean
  onDetails: (project: Project, trigger: HTMLButtonElement) => void
}

export default function ProjectCard({ project, number, filtered, onDetails }: ProjectCardProps) {
  const titleId = useId()
  return <article className="project-card" id={project.slug} aria-labelledby={titleId}
    data-featured={Boolean(project.featured)} data-filtered={filtered} data-enter>
    <div className="project-card-content">
      <div className="project-meta">
        {project.featured && <span>Featured mission</span>}
        <span>{project.category}</span>
        {project.status && <span>{project.status}</span>}
      </div>
      <h3 id={titleId}>{project.title}</h3>
      <p className="project-summary">{project.summary}</p>
      {Boolean(project.technologies?.length) && <ul className="mission-tags" aria-label="Technology stack">
        {project.technologies!.map(technology => <li key={technology}>{technology}</li>)}
      </ul>}
      <div className="project-actions">
        {hasProjectDetails(project) && <button type="button" className="button primary-button" aria-haspopup="dialog"
          aria-label={'View details: ' + project.title} onClick={event => onDetails(project, event.currentTarget)}>View mission <ArrowUpRight size={16} aria-hidden="true" /></button>}
        <ProjectActions project={project} />
      </div>
    </div>
    <ProjectVisual project={project} number={number} />
  </article>
}
