import { lazy, useEffect, useState } from 'react'
import DetailBoundary from '@/components/DetailBoundary'
import type { Project } from '@/types/portfolio'
import ProjectCard from './ProjectCard'

const ProjectDetails = lazy(() => import('./ProjectDetailsModal'))

export default function ProjectCollection({ projects }: { projects: readonly Project[] }) {
  const [filter, setFilter] = useState<Project['category'] | null>(null)
  const [selection, setSelection] = useState<{ project: Project; trigger: HTMLButtonElement } | null>(null)
  const [stages, setStages] = useState<Record<string, string>>({})
  const categories = [...new Set(projects.map(project => project.category))]
  const ordered = [...projects].sort((first, second) => Number(Boolean(second.featured)) - Number(Boolean(first.featured)))

  function open(project: Project, trigger: HTMLButtonElement) {
    setSelection(current => ({ project, trigger: current?.trigger ?? trigger }))
  }

  useEffect(() => {
    function revealLinkedProject(event: Event) {
      const hash = (event as CustomEvent<string>).detail
      if (projects.some(project => '#' + project.slug === hash)) setFilter(null)
    }
    window.addEventListener('portfolio:follow-link', revealLinkedProject)
    return () => window.removeEventListener('portfolio:follow-link', revealLinkedProject)
  }, [projects])

  // Keep all mission anchors mounted for direct project URLs.
  const isVisible = (project: Project) => !filter || filter === project.category
  return <div className="project-collection">
    {categories.length > 1 && <div className="project-filters" role="group" aria-label="Filter missions">
      <button type="button" aria-pressed={!filter} onClick={() => setFilter(null)}>All</button>
      {categories.map(category => <button key={category} type="button" aria-pressed={filter === category}
        onClick={() => setFilter(category)}>{category}</button>)}
    </div>}
    {projects.length === 0 && <p className="empty-state">No projects are listed yet.</p>}
    <div className="projects-grid">
      {ordered.map(project => <ProjectCard key={project.id} project={project} number={projects.indexOf(project) + 1}
        filtered={!isVisible(project)} onDetails={open} />)}
    </div>
    {selection && <DetailBoundary onDismiss={() => setSelection(null)}>
      <ProjectDetails project={selection.project} projects={projects} onSwitch={open}
        number={projects.indexOf(selection.project) + 1} trigger={selection.trigger} onDismiss={() => setSelection(null)}
        initialStageId={stages[selection.project.id]}
        onStageChange={id => setStages(current => ({ ...current, [selection.project.id]: id }))} />
    </DetailBoundary>}
  </div>
}
