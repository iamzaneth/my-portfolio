import { useId, useLayoutEffect, useRef, type ComponentPropsWithRef, type KeyboardEvent, type MouseEvent } from 'react'

const focusable = 'a[href], button:enabled, input:enabled, select:enabled, textarea:enabled, summary, [tabindex]'

function cycleFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== 'Tab') return
  const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(focusable))
    .filter(element => element.tabIndex >= 0 && !element.closest('[inert], [hidden]') && element.getClientRects().length > 0)
  const first = controls[0]
  const last = controls.at(-1)
  if (document.activeElement !== (event.shiftKey ? first : last)) return
  event.preventDefault()
  const next = event.shiftKey ? last : first
  next?.focus()
}

function closeAnimatedDialog(dialog: HTMLDialogElement | null, animationName: string) {
  if (!dialog?.open || dialog.dataset.closing === 'true') return
  dialog.dataset.closing = 'true'

  const exit = dialog.getAnimations().find(
    animation => animation instanceof CSSAnimation && animation.animationName === animationName,
  )
  function close() {
    if (dialog?.open) dialog.close()
  }

  if (exit) void exit.finished.then(close, close)
  else close()
}

export function useDetailsDialog(trigger: HTMLButtonElement, onDismiss: () => void, exitAnimation: string) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useLayoutEffect(() => {
    window.dispatchEvent(new Event('portfolio:dialog-open'))
    const element = dialog.current!
    const body = document.body
    const scroll = { x: window.scrollX, y: window.scrollY }
    const previousBodyStyle = body.style.cssText
    const gutter = innerWidth - document.documentElement.clientWidth
    const padding = parseFloat(getComputedStyle(body).paddingRight) || 0
    // Fixed positioning also locks background scrolling on mobile browsers.
    Object.assign(body.style, {
      position: 'fixed', top: `${-scroll.y}px`, left: `${-scroll.x}px`,
      width: '100%', overflow: 'hidden', paddingRight: `${padding + gutter}px`,
    })
    element.showModal()
    return () => {
      if (element.open) element.close()
      body.style.cssText = previousBodyStyle
      window.scrollTo({ left: scroll.x, top: scroll.y, behavior: 'instant' })
      queueMicrotask(() => {
        if (document.querySelector('dialog[open]')) return
        if (trigger.isConnected) trigger.focus({ preventScroll: true })
        window.dispatchEvent(new Event('portfolio:dialog-close'))
      })
    }
  }, [trigger])

  function requestClose() {
    closeAnimatedDialog(dialog.current, exitAnimation)
  }

  function backdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return
    const bounds = event.currentTarget.getBoundingClientRect()
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) requestClose()
  }

  const dialogProps = {
    ref: dialog,
    'aria-labelledby': titleId,
    'aria-describedby': descriptionId,
    onKeyDown: cycleFocus,
    onClick: backdropClick,
    onCancel(event) {
      event.preventDefault()
      requestClose()
    },
    onClose(event) {
      if (!event.currentTarget.open) onDismiss()
    },
  } satisfies ComponentPropsWithRef<'dialog'>

  return { dialogProps, titleId, descriptionId, requestClose }
}
