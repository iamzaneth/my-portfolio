export const chapters = [
  { id: 'home', label: 'Home', station: 'Launch Station' },
  { id: 'about', label: 'About', station: 'Identity Core' },
  { id: 'skills', label: 'Toolkit', station: 'Engineering Lab' },
  { id: 'projects', label: 'Projects', station: 'Mission Archive' },
  { id: 'contact', label: 'Contact', station: 'Communication Station' },
] as const

export type ChapterId = (typeof chapters)[number]['id']
export const chapterNumber = (index: number) => String(index + 1).padStart(2, '0')
