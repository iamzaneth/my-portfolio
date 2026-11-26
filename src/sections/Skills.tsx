import { lazy, useState } from 'react'
import DetailBoundary from '@/components/DetailBoundary'
import ChapterBody from '@/features/chapters/ChapterBody'
import SectionHeading from '@/components/SectionHeading'
import TechnologyMap from '@/features/skills/TechnologyMap'
import { skills } from '@/data/skills'

const SkillDetailsModal = lazy(() => import('@/features/skills/SkillDetailsModal'))

export default function Skills() {
  const [selection, setSelection] = useState<{ id: string; trigger: HTMLButtonElement } | null>(null)
  const skill = skills.find(item => item.id === selection?.id)
  return <section id="skills" className="skills-section" aria-labelledby="skills-title">
    <ChapterBody>
      <SectionHeading chapter="skills" aside="Explore the disciplines I use to build data systems and understand how they work.">Inside the <span>engineering lab.</span></SectionHeading>
      <div className="lab-composition">
        <TechnologyMap active={selection?.id ?? null} onSelect={(id, trigger) => setSelection({ id, trigger })} />
        <p className="lab-note" data-enter>Always learning. Always a work in progress.</p>
      </div>
    </ChapterBody>
    {skill && selection && <DetailBoundary onDismiss={() => setSelection(null)}>
      <SkillDetailsModal skill={skill} trigger={selection.trigger} onDismiss={() => setSelection(null)} />
    </DetailBoundary>}
  </section>
}
