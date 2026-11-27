import { useEffect, useState } from 'react'
import { anchorNativeScroll, createCosmicMotion, lerp, scrollPosition } from '@/features/cosmic/cosmicTravel'
import { chapters, type ChapterId } from './chapters'
import { WheelGesture, wheelPixels } from './gestureModel'

type Destination = { index: number; hash: string; element?: HTMLElement; fromBelow?: boolean }
type Travel = { target: Destination; from: number; end: number; focus: boolean }
const travelDuration = 780
const minimumMsPerChapter = 375
const modalOpen = () => Boolean(document.querySelector('dialog[open]'))

export function useChapterNavigation() {
  const [active, setActive] = useState<ChapterId>('home')
  const [motion] = useState(createCosmicMotion)

  useEffect(() => {
    const sections = chapters.map(({ id }) => document.getElementById(id)!)
    const desktop = matchMedia('(min-width: 1024px) and (any-hover: hover) and (any-pointer: fine)')
    const header = document.querySelector<HTMLElement>('.site-header')!
    const gesture = new WheelGesture()
    let current = 0
    let presented = -1
    let hasPresentedHome = false
    let frame = 0
    let readingFrame = 0
    let travel: Travel | undefined
    let arrival: IntersectionObserver | undefined
    let dialogHoldingScroll = false
    let linkAfterDialog: Destination | undefined
    let locationKey = location.hash
    let lastY = scrollY
    let motionY = scrollY
    let stops: number[] = []
    let nativeAnchor: ReturnType<typeof anchorNativeScroll>
    const previousRestoration = history.scrollRestoration
    history.scrollRestoration = 'manual'

    function scrollTo(top: number) {
      window.scrollTo({ top, behavior: 'instant' })
      lastY = scrollY
    }
    const topOf = (element: HTMLElement) => element.getBoundingClientRect().top + scrollY
    const clamp = (y: number) => Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight))
    const top = (index: number) => clamp(topOf(sections[index]) - header.offsetHeight)
    const bottom = (index: number) => Math.max(top(index), clamp(sections[index].getBoundingClientRect().bottom + scrollY - innerHeight))
    const hashFor = (index: number) => '#' + chapters[index].id
    const flightWindow = () => (innerHeight - header.offsetHeight) * .86

    function rememberNative() {
      motionY = scrollY
      nativeAnchor = anchorNativeScroll(motionY, motion.current.position, stops, flightWindow())
    }

    function refreshStops() {
      stops = sections.map((_, index) => top(index))
      if (!travel) rememberNative()
    }

    function present(index: number) {
      if (presented === index) return
      arrival?.disconnect()
      presented = index
      setActive(chapters[index].id)

      const section = sections[index]
      if (index === 0) {
        section.toggleAttribute('data-returning', hasPresentedHome)
        hasPresentedHome = true
      }
      const elements = section.querySelectorAll('[data-enter]')
      elements.forEach(element => element.removeAttribute('data-arriving'))
      if (typeof IntersectionObserver !== 'function') return

      // Start each reveal on arrival, including content farther down a tall chapter.
      arrival = new IntersectionObserver((entries, observer) => {
        if (observer !== arrival) return
        for (const entry of entries) {
          if (entry.intersectionRatio < .12) continue
          entry.target.setAttribute('data-arriving', '')
          observer.unobserve(entry.target)
        }
      }, { threshold: .12, rootMargin: `-${header.offsetHeight}px 0px 0px` })
      elements.forEach(element => arrival?.observe(element))
    }

    function resolve(hash: string): Destination | undefined {
      let element: HTMLElement | null
      try { element = document.getElementById(decodeURIComponent(hash.slice(1))) }
      catch { return }
      if (!element) return
      const index = sections.findIndex(section => section === element.closest('main > section'))
      if (index >= 0) return { index, hash, element }
    }

    function cancel() {
      cancelAnimationFrame(frame)
      frame = 0
      if (travel) sections[travel.from].removeAttribute('data-departing')
      travel = undefined
    }

    function visibleChapter() {
      const line = header.offsetHeight + Math.min(92, innerHeight * .16)
      return sections.reduce((last, section, candidate) => section.getBoundingClientRect().top <= line ? candidate : last, 0)
    }

    function measure() {
      readingFrame = 0
      if (travel || dialogHoldingScroll) return
      const index = visibleChapter()
      if (index !== current) {
        current = index
        locationKey = hashFor(index)
        history.replaceState(history.state, '', locationKey)
      }
      present(current)
      const y = scrollY
      if (y !== motionY) {
        const anchored = nativeAnchor?.(y)
        if (anchored === undefined) nativeAnchor = undefined
        const progress = anchored ?? scrollPosition(y, stops, flightWindow())
        if (progress !== motion.current.position) motion.publish(progress, true)
        motionY = y
      }
    }

    function scheduleMeasure() {
      if (travel || dialogHoldingScroll) return
      if (location.hash === locationKey) lastY = scrollY
      if (!readingFrame) readingFrame = requestAnimationFrame(measure)
    }

    function position(target: Destination) {
      if (target.fromBelow) return bottom(target.index)
      if (target.element && target.element !== sections[target.index] && target.element.getClientRects().length) {
        return clamp(topOf(target.element) - header.offsetHeight - 16)
      }
      return top(target.index)
    }

    function finish({ target, focus }: Travel) {
      cancel()
      scrollTo(position(target))
      current = target.index
      motion.publish(target.index)
      rememberNative()
      if (focus) {
        const element = target.element ?? sections[target.index]
        element.tabIndex = -1
        element.focus({ preventScroll: true })
      }
    }

    function navigate(target: Destination, { focus = false, instant = false, record = true, start = scrollY } = {}) {
      const from = visibleChapter()
      cancel()
      cancelAnimationFrame(readingFrame)
      readingFrame = 0
      if (record && location.hash !== target.hash) history.pushState(history.state, '', target.hash)
      locationKey = location.hash
      const next = { target, from, end: position(target), focus }
      present(target.index)
      if (instant || Math.abs(start - next.end) < 2) { finish(next); return }

      travel = next
      if (from !== target.index) sections[from].setAttribute('data-departing', '')
      if (scrollY !== start) scrollTo(start)

      const origin = motion.current.position
      const duration = Math.max(travelDuration, minimumMsPerChapter * Math.abs(target.index - origin))
      let started: number | undefined
      function tick(now: number) {
        started ??= now
        const t = Math.min(1, (now - started) / duration)
        if (t === 1) { finish(next); return }
        const eased = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
        scrollTo(start + (next.end - start) * eased)
        motion.publish(lerp(origin, target.index, eased), true)
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }

    function adjacent(direction: number, focus = false) {
      const index = current + direction
      if (index >= 0 && index < sections.length) navigate({ index, hash: hashFor(index), fromBelow: direction < 0 }, { focus })
    }

    function wheel(event: WheelEvent) {
      if (!desktop.matches || dialogHoldingScroll || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey
        || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('input, textarea, select, [contenteditable], [role="slider"]')) return
      const mode = event.deltaMode
      const delta = wheelPixels(event.deltaY, mode, innerHeight - header.offsetHeight)
      if (!delta) return
      const direction = Math.sign(delta)
      const locked = Boolean(travel)
      const boundary = locked ? scrollY : direction > 0 ? bottom(current) : top(current)
      const remaining = (boundary - scrollY) * direction
      const result = gesture.feed(delta, mode, performance.now(), remaining > 2, locked)
      event.preventDefault()
      if (result === 'read') scrollTo(scrollY + direction * Math.min(Math.abs(delta), remaining))
      if (result === 'advance') adjacent(direction)
    }

    function key(event: KeyboardEvent) {
      if (!desktop.matches || dialogHoldingScroll || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('a, button, summary, input, textarea, select, [contenteditable], [role="slider"], [role="tab"]')) return
      if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault()
        if (event.repeat) return
        const index = event.key === 'Home' ? 0 : sections.length - 1
        navigate({ index, hash: hashFor(index), fromBelow: event.key === 'End' }, { focus: true })
        return
      }

      const direction = ['ArrowDown', 'PageDown'].includes(event.key) ? 1 : ['ArrowUp', 'PageUp'].includes(event.key) ? -1 : 0
      if (!direction) return
      event.preventDefault()
      if (travel) return
      const boundary = direction > 0 ? bottom(current) : top(current)
      if ((boundary - scrollY) * direction > 2) {
        const step = event.key.startsWith('Page') ? (innerHeight - header.offsetHeight) * .86 : 56
        scrollTo(direction > 0 ? Math.min(boundary, scrollY + step) : Math.max(boundary, scrollY - step))
        return
      }
      if (!event.repeat) adjacent(direction, true)
    }

    function anchor(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || modalOpen()) return
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null
      const target = link && resolve(link.hash)
      if (!target) return
      event.preventDefault()
      if (dialogHoldingScroll) linkAfterDialog = target
      else navigate(target, { focus: true })
    }

    function restore() {
      if (dialogHoldingScroll || location.hash === locationKey) return
      locationKey = location.hash
      gesture.reset()
      const target = resolve(location.hash)
      if (target || !location.hash) navigate(target ?? { index: 0, hash: '#home' }, { record: false, start: lastY })
      else scheduleMeasure()
    }

    function hashChange() {
      // A browser may apply the fragment's native jump after popstate starts travel.
      if (travel && location.hash === locationKey) scrollTo(lastY)
      else restore()
    }

    function resize() {
      if (dialogHoldingScroll) return
      if (travel) travel.end = position(travel.target)
      else if (desktop.matches) scrollTo(Math.min(bottom(current), Math.max(top(current), scrollY)))
      else scheduleMeasure()
      refreshStops()
    }

    function holdMotion() {
      cancel()
      motion.publish(motion.current.position)
      rememberNative()
    }

    function interrupt() {
      if (travel) holdMotion()
      scheduleMeasure()
    }

    function followDialogLink(event: Event) {
      const target = resolve((event as CustomEvent<string>).detail)
      if (!target) return
      if (dialogHoldingScroll) linkAfterDialog = target
      else navigate(target, { focus: true })
    }

    function beforeDialog() {
      dialogHoldingScroll = true
      holdMotion()
    }

    function afterDialog() {
      dialogHoldingScroll = false
      if (linkAfterDialog) {
        const target = linkAfterDialog
        linkAfterDialog = undefined
        navigate(target, { focus: true })
        return
      }
      restore()
      scheduleMeasure()
    }

    refreshStops()
    const initial = resolve(location.hash)
    if (initial) navigate(initial, { record: false, instant: true })
    else {
      motion.publish(scrollPosition(scrollY, stops, flightWindow()))
      rememberNative()
      scheduleMeasure()
    }
    const layout = typeof ResizeObserver === 'function' ? new ResizeObserver(refreshStops) : null
    sections.forEach(section => layout?.observe(section))
    layout?.observe(header)

    window.addEventListener('scroll', scheduleMeasure, { passive: true })
    window.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', key)
    window.addEventListener('resize', resize)
    window.addEventListener('popstate', restore)
    window.addEventListener('hashchange', hashChange)
    window.addEventListener('touchstart', interrupt, { passive: true })
    window.addEventListener('portfolio:dialog-open', beforeDialog)
    window.addEventListener('portfolio:dialog-close', afterDialog)
    window.addEventListener('portfolio:follow-link', followDialogLink)
    document.addEventListener('click', anchor)
    desktop.addEventListener('change', resize)

    return () => {
      cancel()
      arrival?.disconnect()
      cancelAnimationFrame(readingFrame)
      layout?.disconnect()
      history.scrollRestoration = previousRestoration
      window.removeEventListener('scroll', scheduleMeasure)
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      window.removeEventListener('resize', resize)
      window.removeEventListener('popstate', restore)
      window.removeEventListener('hashchange', hashChange)
      window.removeEventListener('touchstart', interrupt)
      window.removeEventListener('portfolio:dialog-open', beforeDialog)
      window.removeEventListener('portfolio:dialog-close', afterDialog)
      window.removeEventListener('portfolio:follow-link', followDialogLink)
      document.removeEventListener('click', anchor)
      desktop.removeEventListener('change', resize)
    }
  }, [motion])
  return { chapter: active, motion }
}
