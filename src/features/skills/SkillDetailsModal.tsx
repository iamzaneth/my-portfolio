import { useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, X } from 'lucide-react'
import { useDetailsDialog } from '@/components/useDetailsDialog'
import { skills } from '@/data/skills'
import { projects } from '@/data/projects'
import { technologyDescriptions } from '@/data/technologyDescriptions'
import { skillIcons } from './skillIcons'
import SkillDisclosure from './SkillDisclosure'

type Skill = (typeof skills)[number]
export default function SkillDetailsModal({ skill, trigger, onDismiss }: { skill: Skill; trigger: HTMLButtonElement; onDismiss: () => void }) {
  const { dialogProps, titleId, descriptionId, requestClose } = useDetailsDialog(trigger, onDismiss, 'skill-dialog-exit')
  const Icon = skillIcons[skill.icon]
  const [technology, setTechnology] = useState<string | null>(null)
  const associated = technology ? projects.filter(project => project.technologies?.includes(technology)) : []

  function followProject(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const hash = event.currentTarget.hash
    onDismiss()
    requestAnimationFrame(() => window.dispatchEvent(new CustomEvent('portfolio:follow-link', { detail: hash })))
  }

  return createPortal(<dialog className="skill-dialog" {...dialogProps}>
    <div className="skill-dialog-toolbar"><span>TOOLKIT / DISCIPLINE {skill.number}</span><button type="button" autoFocus onClick={requestClose} aria-label="Close toolkit details">Close <X size={18} aria-hidden="true" /></button></div>
    <div className="skill-dialog-body" tabIndex={0} role="region" aria-label={`${skill.title} details`}>
      <div className="skill-dialog-identity"><span className="capability-icon"><Icon size={30} strokeWidth={1.4} aria-hidden="true" /></span><span>{skill.focus === 'core' ? 'Core focus' : 'Supporting discipline'}</span></div>
      <h2 id={titleId}>{skill.title}</h2><p id={descriptionId} className="skill-description">{skill.description}</p>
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
