import type { ReactNode } from 'react'
import { chapterNumber, chapters, type ChapterId } from '@/features/chapters/chapters'

export function StationLabel({ chapter }: { chapter: ChapterId }) {
  const index = chapters.findIndex(item => item.id === chapter)
  return <p className="station-label" data-enter={chapter === 'home' ? '' : undefined}>
    <i aria-hidden="true" /> <span>{chapterNumber(index)} /</span> {chapters[index].station}
  </p>
}

export default function SectionHeading({ chapter, children, aside }: { chapter: ChapterId; children: ReactNode; aside?: string }) {
  return <div className="section-heading" data-enter>
    <div>
      <StationLabel chapter={chapter} />
      <h2 id={chapter + '-title'}>{children}</h2>
    </div>
    {aside && <p className="section-aside">{aside}</p>}
  </div>
}
