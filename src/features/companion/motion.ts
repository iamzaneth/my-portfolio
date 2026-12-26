import { depthScale, Footwork, groundOffset } from './footwork.ts'
import { Tail } from './tail.ts'

export const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x))
const ease = (x: number, target: number, rate: number, dt: number) => target + (x - target) * Math.exp(-rate * dt)
export const duration = { pounce: .42, purr: 2.6, roll: .35, fall: 3.6, meow: 1.1, stretch: 2.8, wake: 2.8, loading: 3.2 }
export const sprintSpeed = 1380
type Action = keyof typeof duration
export function ramp(a: number, b: number, time: number) {
  const p = clamp((time-a)/(b-a),0,1)
  return p*p*(3-2*p)
}

const shortest = (angle: number) => Math.atan2(Math.sin(angle),Math.cos(angle))
const windupYaw = -2.14
const tumbleArc = 6*Math.PI - 1.24 - windupYaw

// Leave the spot within reach of the forepaws in whichever direction the
// cat approaches. Inside that radius it can track the spot without translating.
export function chaseTarget(cat: Companion, x: number, y: number, width: number, height: number) {
  const dx = x-cat.x, dz = (y-cat.y+groundOffset*cat.scale)/depthScale
  const distance = Math.hypot(dx,dz)
  const advance = Math.max(0, 1-31*cat.scale/Math.max(1,distance))
  return {
    x: clamp(cat.x+dx*advance, 43, width-43),
    y: clamp(cat.y+dz*depthScale*advance, 0, height-13),
    heading: distance < 5 ? cat.yaw : Math.atan2(dx,dz),
  }
}

export class Companion {
  x = 0
  y = 0
  scale = 1
  facing = 1
  stride = 0
  speed = 0
  yaw = 0
  glance = 0
  tail = new Tail()
  gait = 0
  crouch = 0
  feet = new Footwork()
  turning = 0
  backing = false
  paw = -1
  run = 0
  sleep = 0
  sit = 1
  idle = 0
  time = 0
  action: Action | null = null
  progress = 0
  private axisX = 0
  private axisY = 0
  private startX = 0
  private startY = 0
  private extreme = 0
  private turns = 0
  private lastTurn = -Infinity
  private briskTurns = 0
  private lastGesture = -2
  private windup = 0
  staggerAt?: { x: number, y: number }

  play(action: Action) {
    this.action = action
    this.staggerAt = undefined
    this.progress = this.turns = this.briskTurns = this.idle = 0
    if (action==='purr' || action==='fall') this.lastGesture = this.time
    if (action==='fall') this.windup = shortest(windupYaw-this.yaw)
  }

  get stretch() {
    const t = this.progress
    if (this.action==='wake') return ramp(.27,.47,t)*(1-ramp(.71,.95,t))
    if (this.action==='stretch') return ramp(0,.16,t)*(1-ramp(.82,1,t))
    return this.idle===0 ? 4*this.sleep*(1-this.sleep) : 0
  }

  get curl() {
    return this.action==='roll' ? ramp(0,.21,this.progress)*(1-ramp(.72,.98,this.progress)) : 0
  }

  get somersault() {
    return this.action==='roll' ? 2*Math.PI*ramp(.09,.88,this.progress) : 0
  }

  get pawLift() {
    if (this.action!=='pounce') return 0
    const p = this.progress
    return ramp(0,.18,p)*(1-ramp(.29,.43,p))
  }

  get strike() {
    if (this.action!=='pounce') return 0
    const p = this.progress
    return ramp(.29,.415,p)*(1-ramp(.51,.81,p))
  }

  get fallen() {
    return this.action==='fall' ? ramp(.591,.655,this.progress)*(1-ramp(.876,.965,this.progress)) : 0
  }

  get spin() {
    if (this.action!=='fall') return 0
    // Integrate the angular speed through push-off, two braking phases
    // and the final coast. Adjacent phases share the same velocity.
    const seconds = this.progress*duration.fall
    // Pull the paws inward for the middle rotation, then extend to brake.
    const tuck = ramp(.54,.82,seconds)*(1-ramp(1.15,1.42,seconds))
    const t = clamp(seconds-.34+.022*tuck,0,1.3)
    if (t<.18) return (13*t*t/.18)/19.92
    if (t<.52) return (2.34 + (t-.18)*(26-2*(t-.18)/.34))/19.92
    if (t<.88) return (10.5 + (t-.52)*(22-4*(t-.52)/.36))/19.92
    return 1-7*(1.3-t)**2/(.42*19.92)
  }

  get dizzy() {
    return this.action==='fall' ? ramp(.211,.227,this.progress)*(1-ramp(.872,.927,this.progress)) : 0
  }

  // Learn the stroke axis from the first movement. Curved paths reset the
  // gesture, so a slow circle cannot trigger a spin or a fall.
  stroke(x: number, ms: number, y = 0) {
    if (this.action || this.time-this.lastGesture<1.2) return
    const dx = x-this.startX, dy = y-this.startY
    const elapsed = ms-this.lastTurn
    const cross = Math.abs(this.axisX*dy-this.axisY*dx)
    if (elapsed>480 || cross>Math.max(9,this.extreme*.32)) {
      this.turns = this.briskTurns = this.extreme = this.axisX = this.axisY = 0
      this.startX = x
      this.startY = y
      this.lastTurn = ms
      return
    }
    if (!this.extreme) {
      const span = Math.hypot(dx,dy)
      if (span<=12) return
      this.axisX = dx/span
      this.axisY = dy/span
      this.lastTurn = ms
    }
    const along = this.axisX*dx+this.axisY*dy
    this.extreme = Math.max(this.extreme,along)
    if (this.extreme-along<12) return
    this.briskTurns = this.extreme>=48 && elapsed<170 ? this.briskTurns+1 : 0
    this.turns++
    this.startX += this.axisX*this.extreme
    this.startY += this.axisY*this.extreme
    this.axisX *= -1
    this.axisY *= -1
    this.extreme -= along
    this.lastTurn = ms
    if (this.briskTurns>=3) {
      this.play('fall')
      // Gather the paws at the middle of the shake, avoiding a jump to
      // the last cursor extreme when the spin starts.
      const half = (this.extreme+along)/2
      const dx = this.startX+this.axisX*half-this.x
      const dy = this.startY+this.axisY*half-this.y
      const distance = Math.max(1,Math.hypot(dx,dy))
      const fraction = Math.min(52/distance, Math.max(.18,1-20/distance))
      this.staggerAt = { x:this.x+dx*fraction, y:this.y+dy*fraction }
    }
    else if (this.turns>=3 && !this.briskTurns) this.play('purr')
  }

  step(dt: number, tx: number, ty: number, scale: number, heading?: number, backing=false) {
    this.backing = backing
    // Resolve the short stance of a running paw even on 30 Hz displays.
    const count = Math.ceil(dt*120)
    for (let i=0; i<count; i++) this.advance(dt/count, tx, ty, scale, heading)
  }

  private advance(dt: number, tx: number, ty: number, scale: number, heading?: number) {
    const previousYaw = this.yaw
    const previousScale = this.scale
    this.time += dt
    if (this.action) {
      if (this.action === 'purr') {
        const u = this.progress
        const v = Math.min(1,u+dt/duration.purr)
        this.yaw += 2*Math.PI*(ramp(.1,.88,v)-ramp(.1,.88,u))
      }
      const before = this.spin
      const phase = this.progress
      this.progress += dt / (this.action==='pounce' && this.paw===0 ? .52 : duration[this.action])
      if (this.action==='fall') {
        const push = ramp(0,.095,this.progress)-ramp(0,.095,phase)
        this.yaw += this.windup*push + tumbleArc*(this.spin-before)
      }
      if (this.progress >= 1) {
        this.action = null
        this.progress = 0
      }
    }
    const dx = tx - this.x, dy = ty - this.y
    const distance = Math.hypot(dx, dy)
    // Take the shortest turn across +/-PI. The head leads and the tail lags.
    const pursuing = distance > 3 || (distance > .6 && this.speed > 7)
    const aim = heading ?? (pursuing ? Math.atan2(dx, dy/depthScale) : this.yaw)
    const turn = shortest(aim-this.yaw)
    const margin = pursuing ? 0 : .055
    const correction = Math.sign(turn)*Math.max(0,Math.abs(turn)-margin)
    const turnLimit = Math.abs(turn)>1.4 ? 11.5 : 7.5
    const yawRate = clamp(correction*12,-turnLimit,turnLimit)*(1-this.curl)
    this.turning = this.action === 'purr' || this.action==='fall' ? 0 : ease(this.turning,yawRate,20,dt)
    this.yaw += this.turning*dt
    const omega = this.action==='fall' ? 0 : (this.yaw-previousYaw)/dt
    const pivoting = Math.abs(omega) > .25
    this.glance = ease(this.glance, this.action === 'purr' || this.action==='fall' ? 0 : clamp(turn,-.65,.65), 19, dt)

    // Ease into pursuit, then brake close to the pointer.
    const alignment = this.backing ? 1 : Math.max(0, Math.cos(turn))
    // Push off, carry the extra speed through the tuck, then brake on landing.
    const limit = this.backing ? 175 : sprintSpeed*(1+.37*this.curl)
    const desired = distance <= .25 ? 0 : Math.min(limit, distance * 15) * alignment
    this.speed = ease(this.speed, desired, desired > this.speed ? 14 : 27, dt)
    const travel = Math.min(this.speed * dt * (1-this.curl*(1-alignment)), distance)
    const fraction = distance > .25 ? travel/distance : 0
    this.x += dx*fraction
    this.y += dy*fraction
    this.scale = ease(this.scale, scale, 9, dt)
    const vx = dx*fraction/(dt*this.scale)
    const vz = (dy*fraction-groundOffset*(this.scale-previousScale))/(dt*this.scale*depthScale)
    this.gait = ease(this.gait, clamp((Math.hypot(this.speed,omega*16)-3)/24,0,1), 16, dt)
    this.run = ease(this.run, this.backing ? 0 : ramp(130,220,this.speed), 14, dt)
    this.crouch = ease(this.crouch, this.gait * (1-this.run)*clamp(this.speed/38,0,1)*(this.backing ? .4 : 1), 10, dt)
    this.idle = pursuing || pivoting || this.action ? 0 : this.idle + dt
    const resting = this.idle>.68 || this.action==='loading'
    this.sit = ease(this.sit, distance < 6 && !pivoting && resting ? 1 : 0, 9, dt)
    if (this.action==='wake') this.sleep = 1-ramp(.04,.35,this.progress)
    else if (this.idle>1.74) this.sleep = ramp(1.74,2.72,this.idle)
    else this.sleep = ease(this.sleep,0,13,dt)
    this.feet.advance(this,dt,vx,vz,omega)
    this.tail.advance(this,dt,(this.yaw-previousYaw)/dt)
  }
}
