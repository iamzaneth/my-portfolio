export function wheelPixels(delta: number, mode: number, viewport: number) {
  return delta * (mode === 1 ? 16 : mode === 2 ? viewport : 1)
}

// Reading and chapter travel each own a complete burst, including its inertial tail.
export class WheelGesture {
  private last = -Infinity
  private quiet = 260
  private direction = 0
  private distance = 0
  private owner: 'reading' | 'chapter' | null = null

  feed(delta: number, mode: number, now: number, canRead: boolean, locked: boolean) {
    if (now - this.last >= this.quiet) this.reset()
    this.last = now
    this.quiet = mode === 0 ? 260 : 180
    if (locked) this.owner = 'chapter'
    if (this.owner === 'chapter') return 'consume'
    if (this.owner === 'reading') return canRead ? 'read' : 'consume'
    if (canRead) {
      this.owner = 'reading'
      return 'read'
    }

    const direction = Math.sign(delta)
    if (direction !== this.direction) this.distance = 0
    this.direction = direction
    this.distance += Math.abs(delta)
    if (this.distance < (mode === 0 ? 42 : 16)) return 'consume'
    this.owner = 'chapter'
    return 'advance'
  }

  reset() {
    this.last = -Infinity
    this.direction = 0
    this.distance = 0
    this.owner = null
  }
}
