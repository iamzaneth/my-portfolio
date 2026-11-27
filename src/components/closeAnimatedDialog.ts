export function closeAnimatedDialog(dialog: HTMLDialogElement | null, animationName: string) {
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
