import { useEffect, useRef } from 'react'
import { getReducedMotion, subscribeToMotionPreference } from '@/hooks/useMotionPreference'
import './comet.css'

export default function CometCursor() {
  const trail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const capability = matchMedia('(hover: hover) and (pointer: fine)')
    const particles = Array.from(trail.current!.children) as HTMLElement[]
    let index = 0
    let last = 0

    function move(event: PointerEvent) {
      if (document.hidden || event.pointerType !== 'mouse' || event.timeStamp - last < 26 || document.querySelector('dialog[open]')) return
      last = event.timeStamp
      const particle = particles[index++ % particles.length]
      particle.style.translate = event.clientX + 'px ' + event.clientY + 'px'
      particle.getAnimations().forEach(animation => animation.cancel())
      particle.animate([{ opacity: .58, transform: 'scale(1)' }, { opacity: 0, transform: 'translate(-7px, 5px) scale(.2)' }],
        { duration: 240, easing: 'ease-out' })
    }

    function stop() {
      particles.forEach(particle => particle.getAnimations().forEach(animation => animation.cancel()))
    }

    function sync() {
      window.removeEventListener('pointermove', move)
      if (capability.matches && !getReducedMotion() && !document.hidden) window.addEventListener('pointermove', move, { passive: true })
      else stop()
    }

    sync()
    capability.addEventListener('change', sync)
    const unsubscribe = subscribeToMotionPreference(sync)
    document.addEventListener('visibilitychange', sync)
    document.addEventListener('pointerleave', stop)
    return () => {
      capability.removeEventListener('change', sync)
      unsubscribe()
      document.removeEventListener('visibilitychange', sync)
      document.removeEventListener('pointerleave', stop)
      window.removeEventListener('pointermove', move)
      stop()
    }
  }, [])
  return <div ref={trail} className="comet-cursor" aria-hidden="true">{Array.from({ length: 7 }, (_, index) => <i key={index} />)}</div>
}
