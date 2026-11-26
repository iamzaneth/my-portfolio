import { ArrowUpRight, Workflow } from 'lucide-react'
import { skillIcons } from './skillIcons'
import { skills } from '@/data/skills'

const paths = ['M500 0V23H125V64', 'M500 0V23H375V64', 'M500 0V23H625V64', 'M500 0V23H875V64']

export default function TechnologyMap({ active, onSelect }: { active: string | null; onSelect: (id: string, trigger: HTMLButtonElement) => void }) {
  return <div className="technology-map">
    <div className="engineering-core" data-enter><Workflow size={20} aria-hidden="true" /> Engineering core</div>
    <svg className="capability-links" viewBox="0 0 1000 66" preserveAspectRatio="none" aria-hidden="true" data-enter>
      {skills.map((skill, index) => <path key={skill.id} data-link={skill.id} d={paths[index]} />)}
    </svg>
    <div className="technology-clusters">
      {skills.map(skill => {
        const Icon = skillIcons[skill.icon]
        return <button type="button" key={skill.id} className="technology-cluster" data-skill={skill.id} data-enter
          data-selected={active === skill.id} aria-haspopup="dialog" onClick={event => onSelect(skill.id, event.currentTarget)}>
          <span className="capability-top"><span className="capability-icon"><Icon size={23} strokeWidth={1.5} aria-hidden="true" /></span>
            <ArrowUpRight size={17} aria-hidden="true" /></span>
          <strong>{skill.title}</strong>
          <span className="capability-description">{skill.description}</span>
          <span className="capability-tools">{skill.technologies.slice(0, 3).join(' · ')}</span>
        </button>
      })}
    </div>
  </div>
}
