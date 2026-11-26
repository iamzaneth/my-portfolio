export type ChapterMotion = {
  position: number
  reading: number
  velocity: number
}

export function createChapterMotion() {
  let current: ChapterMotion = { position: 0, reading: 0, velocity: 0 }
  const listeners = new Set<(sample: ChapterMotion) => void>()

  return {
    get current() { return current },
    publish(sample: ChapterMotion) {
      if (sample.position === current.position && sample.reading === current.reading
        && sample.velocity === current.velocity) return
      current = sample
      listeners.forEach(listener => listener(sample))
    },
    subscribe(listener: (sample: ChapterMotion) => void) {
      listeners.add(listener)
      listener(current)
      return () => { listeners.delete(listener) }
    },
  }
}

export type ChapterMotionSource = ReturnType<typeof createChapterMotion>
