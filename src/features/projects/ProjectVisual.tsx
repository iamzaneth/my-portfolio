import { useState, type CSSProperties } from 'react'
import { Activity, Database, Ellipsis, Radio, Server, Workflow } from 'lucide-react'
import type { Project } from '@/types/portfolio'

const icons = { source: Radio, stream: Workflow, storage: Database, backend: Server, chart: Activity }

export default function ProjectVisual({ project, number }: { project: Project; number: number }) {
  const [failedSource, setFailedSource] = useState<string | null>(null)
  if (project.visualization === 'pipeline' && project.pipeline?.length) {
    const stages = project.pipeline
    const preview = stages.length > 5 ? [stages[0], stages[1], null, stages.at(-2)!, stages.at(-1)!] : stages
    return <div className="project-visual project-pipeline-preview" role="img"
      aria-label={project.title + ' architecture overview: ' + stages.map(stage => stage.name).join(' → ')}>
      <p className="pipeline-preview-label" aria-hidden="true">{project.visualTitle}</p>
      <div className="preview-stages" style={{ '--preview-count': preview.length } as CSSProperties} aria-hidden="true">
        {preview.map((stage, index) => {
          const Icon = stage ? icons[stage.icon] : Ellipsis
          return <div className="preview-stage" key={stage?.id ?? 'more'}>
            <span className={'preview-node' + (index === 0 ? ' preview-source' : '')}><Icon size={15} strokeWidth={1.7} /></span>
            <span>{stage?.name ?? '…'}</span>
          </div>
        })}
      </div>
      {project.visualNote && <p className="pipeline-preview-note" aria-hidden="true">{project.visualNote}</p>}
    </div>
  }
  if (project.image?.src && project.image.src !== failedSource) {
    const { src, alt } = project.image
    return <div className="project-visual project-image"><img src={src} alt={alt} width="960" height="600" loading="lazy"
      onError={() => setFailedSource(src)} /></div>
  }
  return <div className="project-visual project-abstract" aria-hidden="true">
    <svg viewBox="0 0 400 160" fill="none" shapeRendering="crispEdges">
      <path d="M30 108h80V60h90v40h88V44h80" stroke="currentColor" strokeWidth="2" />
      <path d="M42 130h80v-20h60v20h60v-44h80" stroke="currentColor" opacity=".25" />
    </svg>
    <span className="project-preview-number">{String(number).padStart(2, '0')}</span>
  </div>
}
