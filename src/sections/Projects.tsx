import ChapterBody from '@/features/chapters/ChapterBody'
import SectionHeading from '@/components/SectionHeading'
import { ArrowUpRight } from 'lucide-react'
import { projects } from '@/data/projects'
import { profile } from '@/data/profile'
import ProjectCollection from '@/features/projects/ProjectCollection'

export default function Projects() {
  return (
    <section id="projects" className="projects-section" aria-labelledby="projects-title">
      <ChapterBody>
        <SectionHeading chapter="projects" aside="Explore the architecture, implementation, and decisions behind my projects.">Engineering <span>missions.</span></SectionHeading>
        <ProjectCollection projects={projects} />
        <div className="archive-footer" data-enter>
          <a href={profile.github} target="_blank" rel="noreferrer" className="text-link">Follow the commits on GitHub <ArrowUpRight size={16} aria-hidden="true" /></a>
        </div>
      </ChapterBody>
    </section>
  )
}
