import { catSprites } from './catSprites.ts'

type Action = keyof typeof catSprites
type Interaction = 'wave' | 'curious'

const autonomousActions = [
  { action: 'lookAround', weight: 5 },
  { action: 'zeroGAdjustment', weight: 4 },
  { action: 'wave', weight: 2 },
  { action: 'leftWave', weight: 2 },
  { action: 'happy', weight: 2 },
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

export function animateCat(stage: HTMLElement, show: (frame: number) => void) {
  let now = 0
  let active = false
  let action: Action = 'idle'
  let step = 0
  let frameUntil = 0
  let frameStarted = 0
  let previousFrame = 0
  let currentFrame = 0
  const sample = { from: 0, to: 0, progress: 1 }
  let queued: Interaction | undefined
  let previousAction: Action | undefined
  let lastInteraction = now
  let hoverAfter = 0
  let blinkAt = lastInteraction + between(1250, 2550)
  let actionAt = lastInteraction + between(6900, 9800)

  function draw() {
    const [frame, duration] = catSprites[action][step]
    previousFrame = currentFrame
    currentFrame = frame
    frameStarted = now
    show(frame)
    frameUntil = now + duration
  }

  function play(next: Action) {
    action = next
    step = 0
    stage.dataset.action = next
    draw()
  }

  function wake() {
    if (!active) return
    lastInteraction = now
    if (action !== 'sleeping') return
    blinkAt = lastInteraction + between(2600, 4800)
    actionAt = lastInteraction + between(6800, 10500)
    play('waking')
  }

  function advance() {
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

    if (now < frameUntil) return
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
    if (next === 'curious' && now < hoverAfter) return
    hoverAfter = now + 5500
    wake()
    actionAt = Math.max(actionAt, now + 5800)
    if (action === next) return
    if (action === 'idle') play(next)
    else if (next === 'wave' || !queued) queued = next
  }

  const events = ['pointerdown', 'keydown', 'scroll'] as const
  events.forEach(event => window.addEventListener(event, wake, { passive: true }))
  play('idle')

  return {
    interact,
    get action() { return action },
    sample() {
      sample.from = previousFrame; sample.to = currentFrame
      sample.progress = Math.min(1, Math.max(0, (now - frameStarted) / Math.min(180, frameUntil - frameStarted)))
      return sample
    },
    setActive(value: boolean) { active = value },
    tick(time: number) {
      now = time
      if (active) advance()
    },
    stop() {
      events.forEach(event => window.removeEventListener(event, wake))
      stage.dataset.action = 'idle'
      show(0)
    },
  }
}
