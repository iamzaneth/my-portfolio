const holdMs = 500
const dragThreshold = 8

function isAuxiliary(event: MouseEvent) {
  return event.button === 1 || event.button === 2
}

function block(event: Event) {
  event.preventDefault()
  event.stopImmediatePropagation()
}

// Capture before React so controls behave consistently with Orbit on or off.
export function installMouseControls(target: Window = window) {
  const events = new AbortController()
  const options = { capture: true, signal: events.signal }
  let down: PointerEvent | undefined
  let cancelled = false

  function start(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || (event.button !== 0 && !isAuxiliary(event))) return
    down = event
    cancelled = false
    if (isAuxiliary(event)) {
      // Let the paw listener on this same window see the press.
      event.preventDefault()
      event.stopPropagation()
    }
  }

  function checkDrag(event: PointerEvent) {
    if (!down || down.pointerId !== event.pointerId || cancelled) return
    cancelled = Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > dragThreshold
  }

  function finish(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    const auxiliary = isAuxiliary(event)
    if (!down || down.pointerId !== event.pointerId) {
      if (auxiliary) block(event)
      return
    }
    // A fast drag can end between two pointermove samples.
    checkDrag(event)
    cancelled ||= event.timeStamp - down.timeStamp >= holdMs || event.button !== down.button
    cancelled ||= auxiliary && down.target !== event.target
    down = undefined
    if (cancelled) block(event)
    // Short auxiliary presses still reach custom controls such as the ID card.
    else if (auxiliary) event.preventDefault()
  }

  function guard(event: MouseEvent) {
    if ('pointerType' in event && event.pointerType && event.pointerType !== 'mouse') return
    if (event.type === 'contextmenu' || isAuxiliary(event)) block(event)
    // A browser may send a click after pointerup was cancelled. Keyboard
    // activation has a click count of zero and must still reach the control.
    else if (cancelled && event.detail > 0 && (event.type === 'click' || event.type === 'dblclick')) block(event)
  }

  function reset() {
    down = undefined
    cancelled = false
  }

  target.addEventListener('pointerdown', start, options)
  target.addEventListener('pointermove', checkDrag, options)
  target.addEventListener('pointerup', finish, options)
  for (const type of ['mousedown', 'mouseup', 'contextmenu', 'auxclick', 'click', 'dblclick'] as const) {
    target.addEventListener(type, guard, options)
  }
  target.addEventListener('dragstart', event => {
    if (!down) return
    cancelled = true
    block(event)
  }, options)
  target.addEventListener('pointercancel', event => {
    if (event.pointerId === down?.pointerId) reset()
  }, options)
  target.addEventListener('blur', reset, { signal: events.signal })
  return () => events.abort()
}
