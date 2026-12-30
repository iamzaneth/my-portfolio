// Learn the axis of the first stroke. Restart on a pause or a curved path
// so a slow circle cannot be mistaken for repeated strokes.
export class StrokeTracker {
  private axisX = 0
  private axisY = 0
  private startX = 0
  private startY = 0
  private extreme = 0
  private turns = 0
  private briskTurns = 0
  private lastTurn = -Infinity

  reset() {
    this.lastTurn = -Infinity
  }

  sample(x: number, y: number, ms: number) {
    const dx = x - this.startX
    const dy = y - this.startY
    const elapsed = ms - this.lastTurn
    const cross = Math.abs(this.axisX * dy - this.axisY * dx)
    if (elapsed > 480 || cross > Math.max(9, this.extreme * .32)) {
      this.turns = this.briskTurns = this.extreme = this.axisX = this.axisY = 0
      this.startX = x
      this.startY = y
      this.lastTurn = ms
      return
    }

    if (!this.extreme) {
      const span = Math.hypot(dx, dy)
      if (span <= 12) return
      this.axisX = dx / span
      this.axisY = dy / span
      this.lastTurn = ms
    }
    const along = this.axisX * dx + this.axisY * dy
    this.extreme = Math.max(this.extreme, along)
    if (this.extreme - along < 12) return

    const span = this.extreme
    this.briskTurns = span >= 48 && elapsed < 170 ? this.briskTurns + 1 : 0
    this.turns++
    this.startX += this.axisX * span
    this.startY += this.axisY * span
    this.axisX *= -1
    this.axisY *= -1
    this.extreme -= along
    this.lastTurn = ms
    if (this.briskTurns >= 3) {
      return {
        action: 'wobble' as const,
        x: this.startX + this.axisX * span / 2,
        y: this.startY + this.axisY * span / 2,
      }
    }
    if (this.turns >= 3 && !this.briskTurns) return { action: 'purr' as const }
  }
}
