import type { ReactNode } from 'react'

export default function ChapterBody({ children }: { children: ReactNode }) {
  return <div className="page-container chapter-body">{children}</div>
}
