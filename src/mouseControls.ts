// Capture before React, including transparent controls, dialogs and links.
// The portfolio should behave the same with the companion turned off.
export function installMouseControls(target: Window = window) {
  const events = new AbortController()
  const options = { capture: true, signal: events.signal }
  let down: PointerEvent | undefined
  let cancelled = false

  function block(event: Event) {
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  function guard(event: MouseEvent) {
    if ('pointerType' in event && event.pointerType && event.pointerType !== 'mouse') return
    const auxiliary = event.button === 1 || event.button === 2
    if (event.type === 'contextmenu') {
      block(event)
      return
    }
    if (!auxiliary && event.button !== 0) return
    if (event.type === 'pointerdown') {
      down = event as PointerEvent
      cancelled = false
      if (auxiliary) {
        // The companion listens on this same capture target.
        event.preventDefault()
        event.stopPropagation()
      }
      return
    } else if (event.type === 'pointerup' && down) {
      cancelled ||= event.timeStamp - down.timeStamp >= 500 || event.button !== down.button
      if (auxiliary && down.target !== event.target) cancelled = true
      down = undefined
      if (cancelled) block(event)
      // Deliver a completed press to custom controls such as the ID card.
      // Native menus, autoscroll and link activation remain suppressed.
      else if (auxiliary) event.preventDefault()
    } else if (auxiliary) {
      block(event)
    } else if (cancelled && event.detail > 0 && (event.type === 'click' || event.type === 'dblclick')) {
      // Browsers can still send a click after a cancelled pointerup.
      block(event)
    }
  }

  function reset() {
    down = undefined
    cancelled = false
  }
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'contextmenu', 'auxclick', 'click', 'dblclick'] as const) {
    target.addEventListener(type, guard, options)
  }
  target.addEventListener('pointermove', event => {
    if (down && event.pointerId === down.pointerId && Math.hypot(event.clientX-down.clientX,event.clientY-down.clientY) > 8) {
      cancelled = true
    }
  }, options)
  target.addEventListener('dragstart', event => {
    if (!down) return
    cancelled = true
    block(event)
  }, options)
  target.addEventListener('pointercancel', reset, options)
  target.addEventListener('blur', reset, { signal: events.signal })
  return () => events.abort()
}
