import { useEffect, useState, type RefObject } from 'react'

// Ambient illustrations run only while they can actually be seen.
export function useActivity(ref: RefObject<HTMLElement | null>) {
  const [onscreen, setOnscreen] = useState(false)
  const [visible, setVisible] = useState(() => !document.hidden)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => setOnscreen(entry.isIntersecting), { threshold: 0.1 })
      : null
    const measure = () => {
      const { top, bottom, left, right, width, height } = element.getBoundingClientRect()
      setOnscreen(width > 0 && height > 0 && bottom > 0 && top < innerHeight && right > 0 && left < innerWidth)
    }
    if (observer) observer.observe(element)
    else {
      measure()
      window.addEventListener('scroll', measure, { passive: true })
      window.addEventListener('resize', measure)
    }
    const visibility = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      observer?.disconnect()
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [ref])
  return onscreen && visible
}
