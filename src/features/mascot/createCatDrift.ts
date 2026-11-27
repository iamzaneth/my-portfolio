const coastRadius = 8
const maxSpeed = 4.6
const maxRollSpeed = 4

export function createCatDrift(element: HTMLElement) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  // Use percentages of the sprite so the same motion fits the mobile composition.
  let x = -3
  let y = 4
  let vx = 2.9
  let vy = -1.1
  let roll = -8
  let rollSpeed = 3.4
  let frame = 0
  let lastTime: number | undefined

  function tick(now: number) {
    const dt = lastTime === undefined ? 0 : Math.min((now - lastTime) / 1000, .05)
    lastTime = now

    // Coast freely through the center and steer back gradually at the rim.
    const radius = Math.hypot(x, y)
    if (radius > coastRadius) {
      const steering = .85 * (radius - coastRadius) / radius
      vx -= x * steering * dt
      vy -= y * steering * dt
    }
    const speedLimit = Math.max(1, Math.hypot(vx, vy) / maxSpeed)
    vx /= speedLimit
    vy /= speedLimit
    x += vx * dt
    y += vy * dt

    const overRoll = Math.max(0, Math.abs(roll) - 9)
    rollSpeed -= Math.sign(roll) * overRoll * dt
    rollSpeed = Math.max(-maxRollSpeed, Math.min(maxRollSpeed, rollSpeed))
    roll += rollSpeed * dt

    const motionScale = reducedMotion.matches ? .2 : 1
    element.style.transform = `translate3d(${x * motionScale}%, ${y * motionScale}%, 0) rotate(${roll * motionScale}deg)`
    frame = requestAnimationFrame(tick)
  }

  function pause() {
    cancelAnimationFrame(frame)
    lastTime = undefined
  }

  return {
    resume() {
      frame = requestAnimationFrame(tick)
      return pause
    },
    thrust() {
      // The nozzle is to the right of center and exhaust points down in sprite space.
      const angle = roll * Math.PI / 180
      vx += 2.4 * Math.sin(angle)
      vy -= 2.4 * Math.cos(angle)
      rollSpeed -= 2.6
    },
  }
}
