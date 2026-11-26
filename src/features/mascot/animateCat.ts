import { catAtlas, catSprites } from './catSprites'

type Action = keyof typeof catSprites
type Interaction = 'wave' | 'curious'

const autonomousActions = [
  { action: 'lookAround', weight: 5 },
  { action: 'zeroGAdjustment', weight: 4 },
  { action: 'wave', weight: 2 },
  { action: 'helmetAdjustment', weight: 2 },
  { action: 'jetpackCorrection', weight: 1 },
] as const
const sleepAfter = 75_000
const between = (min: number, max: number) => min + Math.random() * (max - min)

function chooseAction(previous?: Action) {
  const choices = autonomousActions.filter(({ action }) => action !== previous)
  let roll = Math.random() * choices.reduce((sum, { weight }) => sum + weight, 0)
  return choices.find(({ weight }) => (roll -= weight) < 0)!.action
}

export function animateCat(stage: HTMLElement, sprite: HTMLElement, ambient: boolean) {
  let timer: ReturnType<typeof setTimeout>
  let action: Action = 'idle'
  let step = 0
  let shown = -1
  let frameUntil = 0
  let queued: Interaction | undefined
  let previousAction: Action | undefined
  let lastInteraction = performance.now()
  let hoverAfter = 0
  let blinkAt = lastInteraction + between(1250, 2550)
  let actionAt = lastInteraction + between(6900, 9800)

  function show(frame: number) {
    if (frame === shown) return
    shown = frame
    const column = frame % catAtlas.columns
    const row = Math.floor(frame / catAtlas.columns)
    sprite.style.backgroundPosition = `${column / (catAtlas.columns - 1) * 100}% ${row / (catAtlas.rows - 1) * 100}%`
  }

  function draw() {
    const [frame, duration] = catSprites[action][step]
    show(frame)
    frameUntil = performance.now() + duration
    schedule()
  }

  function schedule() {
    if (!ambient && action === 'idle') return
    // One clock handles the frame dwell and any action due during a held idle pose.
    const due = action === 'idle' ? Math.min(frameUntil, blinkAt, actionAt, lastInteraction + sleepAfter) : frameUntil
    timer = setTimeout(advance, Math.max(1, Math.ceil(due - performance.now())))
  }

  function play(next: Action) {
    clearTimeout(timer)
    action = next
    step = 0
    stage.dataset.action = next
    draw()
  }

  function wake() {
    lastInteraction = performance.now()
    if (action !== 'sleeping') return
    blinkAt = lastInteraction + between(2600, 4800)
    actionAt = lastInteraction + between(6800, 10500)
    play('waking')
  }

  function advance() {
    const now = performance.now()
    if (action === 'idle') {
      if (now - lastInteraction >= sleepAfter) { play('fallingAsleep'); return }
      if (now >= actionAt) {
        previousAction = chooseAction(previousAction)
        actionAt = now + between(8000, 12500)
        blinkAt = Math.max(blinkAt, now + between(2300, 3200))
        play(previousAction)
        return
      }
      if (now >= blinkAt) {
        blinkAt = now + between(2600, 4850)
        play(Math.random() < .17 ? 'doubleBlink' : 'blink')
        return
      }
    }

    if (now < frameUntil) { schedule(); return }
    if (++step < catSprites[action].length) { draw(); return }
    if (action === 'fallingAsleep') {
      play('sleeping')
      if (now - lastInteraction < sleepAfter) wake()
      return
    }
    const next = queued ?? (action === 'sleeping' ? 'sleeping' : 'idle')
    queued = undefined
    play(next)
  }

  function interact(next: Interaction) {
    if (!ambient) {
      if (next === 'wave' && action === 'idle') play('blink')
      return
    }
    const now = performance.now()
    if (next === 'curious' && now < hoverAfter) return
    hoverAfter = now + 5500
    wake()
    actionAt = Math.max(actionAt, now + 5800)
    if (action === next) return
    if (action === 'idle') play(next)
    else if (next === 'wave' || !queued) queued = next
  }

  const events = ambient ? ['pointerdown', 'keydown', 'scroll'] as const : []
  events.forEach(event => window.addEventListener(event, wake, { passive: true }))
  play('idle')

  return {
    interact,
    stop() {
      clearTimeout(timer)
      events.forEach(event => window.removeEventListener(event, wake))
      stage.dataset.action = 'idle'
      show(0)
    },
  }
}
