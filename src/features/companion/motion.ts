import { clamp, ease, ramp } from './spatialMath.ts'
import { Spine } from './spine.ts'
import { Swim } from './swim.ts'
import { Tail } from './tail.ts'

export const duration = { pounce: .5, purr: 2.6, wobble: 1.95, meow: 1.1, wake: 2.8 }
type Action = keyof typeof duration
export type Point = { x: number, y: number }
export type FlightGoal = Point & {
  yaw: number
  pitch: number
  spot?: Point
  moved?: boolean
  drift?: number
  distant?: boolean
  arc?: { angular: number, cruise: number, drag: number }
}
const cruiseLimit = 1250

export class Companion {
  x = 0
  y = 0
  vx = 0
  vy = 0
  private ax = 0
  private ay = 0
  slip = 0
  baseScale = 1
  scale = 1
  gazeX = 0
  gazeY = 0
  focus = 0
  private still = 0
  facing = 1
  speed = 0
  yaw = 0
  pitch = 0
  spine = new Spine()
  turning = 0
  tiltRate = 0
  glance = 0
  nod = 0
  swim = new Swim()
  tail = new Tail()
  paw = -1
  sleep = 0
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
  anchor?: Point
  private swatX = 0
  private swatY = 0
  private spot?: Point
  private launch = 0
  impact?: Point

  // Keep the small, weightless drift out of the steering feedback loop.
  get displayX() {
    return this.x + 1.6*this.scale*Math.sin(this.time*.98)*(1-this.swim.effort)
  }
  get displayY() {
    return this.y + this.scale*(5.6*Math.sin(this.time*1.65)+1.5*Math.sin(this.time*2.25))*(1-.47*this.swim.burst)
  }

  play(action: Action, spot?: Point) {
    this.action = action
    this.impact = this.anchor = undefined
    this.spot = spot
    this.progress = this.turns = this.briskTurns = this.idle = 0
    if (action==='purr' || action==='wobble') {
      this.lastGesture = this.time
      // Preserve some of the incoming momentum even during a stationary trick.
      const coast = Math.min(.095,55/Math.max(1,this.speed))
      this.anchor = { x:this.x+this.vx*coast, y:this.y+this.vy*coast }
    }
    if (action==='pounce') {
      const dx = spot ? spot.x-this.x : Math.sin(this.yaw)*60
      const dy = spot ? spot.y-this.y : Math.sin(this.pitch)*60
      const gap = Math.max(1,Math.hypot(dx,dy))
      this.swatX = dx/gap
      this.swatY = dy/gap
      this.launch = clamp((gap-43*this.scale)*8.5,0,310)
    }
  }

  get affection() {
    return this.action==='purr' ? Math.sin(Math.PI*this.progress) : 0
  }

  get yawn() {
    return this.action==='wake' ? ramp(.12,.36,this.progress)*(1-ramp(.51,.71,this.progress)) : 0
  }

  get stretch() {
    const t = this.progress
    if (this.action==='wake') return ramp(.27,.47,t)*(1-ramp(.71,.95,t))
    return this.idle===0 ? 4*this.sleep*(1-this.sleep) : 0
  }

  get sway() {
    const t = this.progress
    if (this.action==='purr') return .22*this.affection*Math.sin(2*Math.PI*t)
    if (this.action==='wobble') return .42*this.adrift*Math.sin(5*Math.PI*t)
    return 0
  }

  get blink() {
    return ramp(.021,.094,Math.abs(this.time%3.25-3.12))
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

  get adrift() {
    return this.action==='wobble' ? ramp(0,.12,this.progress)*(1-ramp(.23,.94,this.progress)) : 0
  }

  get dizzy() {
    return this.action==='wobble' ? ramp(.08,.15,this.progress)*(1-ramp(.53,.77,this.progress)) : 0
  }

  // Learn the stroke axis from the first movement. Curved paths reset the
  // gesture, so a slow circle cannot trigger a wobble.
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
      this.play('wobble')
      // Drift toward the middle of the shake, avoiding a jump to
      // the last cursor extreme when the wobble starts.
      const half = (this.extreme+along)/2
      const dx = this.startX+this.axisX*half-this.x
      const dy = this.startY+this.axisY*half-this.y
      const distance = Math.max(1,Math.hypot(dx,dy))
      const fraction = Math.min(52/distance, Math.max(.18,1-20/distance))
      this.anchor = { x:this.x+dx*fraction, y:this.y+dy*fraction }
    }
    else if (this.turns>=3 && !this.briskTurns) this.play('purr')
  }

  step(dt: number, goal: FlightGoal, scale: number) {
    // Bounded integration steps keep the response and tail springs consistent
    // on slower displays, including the first frame after an idle pause.
    this.baseScale = scale
    const count = Math.ceil(dt*120)
    for (let i=0; i<count; i++) this.advance(dt/count, goal, scale)
  }

  private advance(dt: number, goal: FlightGoal, scale: number) {
    this.time += dt
    if (this.action) {
      const before = this.progress
      this.progress += dt / (this.action==='pounce' && this.paw===0 ? .62 : duration[this.action])
      if (this.action==='pounce') {
        // Integrate both impulses over their time windows, even at low frame rates.
        const push = ramp(.035,.2,this.progress)-ramp(.035,.2,before)
        const recoil = ramp(.44,.56,this.progress)-ramp(.44,.56,before)
        const impulse = this.launch*push - (this.paw===0 ? 255 : 166)*recoil
        this.vx += this.swatX*impulse
        this.vy += this.swatY*impulse
        if (before<.44 && this.progress>=.44) {
          const x = this.displayX+this.swatX*46*this.scale
          const y = this.displayY+this.swatY*46*this.scale
          this.impact = this.spot && Math.hypot(this.spot.x-x,this.spot.y-y)<15*this.scale ? this.spot : { x,y }
        }
      }
      if (this.progress >= 1) {
        this.action = null
        this.anchor = this.impact = undefined
        this.progress = 0
      }
    }

    // The gaze leads the shoulders. Yaw is restricted to the front hemisphere
    // so a reversal turns the face through the camera without flipping the cat.
    const turn = goal.yaw-this.yaw, tilt = goal.pitch-this.pitch
    const drift = goal.drift ?? 0
    const { arc } = goal
    const steer = arc ? 12 : 8-4.8*drift
    const response = arc ? 18 : 13-4*drift
    const turnLimit = arc ? 14 : 8
    this.glance = ease(this.glance, clamp(turn,-.65,.65), 22-16*drift, dt)
    this.nod = ease(this.nod, clamp(tilt,-.5,.5), 22-16*drift, dt)
    this.turning = ease(this.turning, clamp(turn*steer,-turnLimit,turnLimit), response, dt)
    this.tiltRate = ease(this.tiltRate, clamp(tilt*steer,-turnLimit,turnLimit), response, dt)
    this.yaw += this.turning*dt
    this.pitch += this.tiltRate*dt
    if (Math.abs(this.yaw)>.14) this.facing = Math.sign(this.yaw)

    const dx = goal.x-this.x, dy = goal.y-this.y
    const distance = Math.hypot(dx,dy)
    const nx = dx/Math.max(1,distance), ny = dy/Math.max(1,distance)
    const forward = this.vx*nx + this.vy*ny
    const lateral = this.vy*nx - this.vx*ny
    const moving = ramp(20,190,distance)
    const slip = arc ? -Math.tanh(arc.angular/9) : moving*Math.tanh(lateral/480)
    this.slip = ease(this.slip, slip, 9, dt)
    this.spine.advance(this,dt,arc?.angular ?? 0)
    // Limit approach speed by stopping distance. A turn preserves more
    // sideways momentum than a head-on stop, curving the path into the turn.
    const gentle = drift*(1-ramp(30,175,this.speed))
    const desired = Math.min(cruiseLimit, Math.sqrt(6500*distance), (5-3*gentle)*distance)
    const swim = this.swim
    const braking = arc ? .35*(this.speed-arc.cruise) : Math.max(this.speed-desired,-forward)
    const pushOff = !this.action && !!goal.distant && forward<.78*desired
    swim.advance(dt,this.time,this.speed,this.turning,braking,pushOff)
    const vx = this.vx, vy = this.vy
    if (arc) {
      // Rotate the velocity itself. Its magnitude decays separately so even
      // a complete U-turn carries the cat through the apex without stopping.
      const theta = arc.angular*dt
      const ratio = ease(this.speed,arc.cruise,arc.drag,dt)/this.speed
      this.vx = (vx*Math.cos(theta)-vy*Math.sin(theta))*ratio
      this.vy = (vy*Math.cos(theta)+vx*Math.sin(theta))*ratio
      this.ax = this.ay = 0
    } else {
      const alignment = 1-.75*ramp(.55,2,Math.hypot(turn,tilt))
      const radial = desired*alignment*(1+.28*swim.kick)-forward
      // Gather before adding forward thrust. Existing momentum, braking and
      // corrections perpendicular to the flight path remain active throughout.
      const resistance = 1-.62*gentle
      const damping = (10.5-5.8*moving)*resistance
      const drive = radial*(radial<0 ? 11.5 : (8.4+4*swim.kick)*swim.thrust)*resistance + damping*forward
      const fx = nx*drive-damping*this.vx, fy = ny*drive-damping*this.vy
      // Bound the total force across both axes. Smooth changes of thrust so a
      // pointer reversal cannot instantly cancel momentum or snap the tail.
      const limit = 4600 + 1900*ramp(0,460,braking) + 4100*swim.kick
      const weight = Math.min(1,limit/Math.max(1,Math.hypot(fx,fy)))
      const responseRate = 32+18*swim.kick
      this.ax = ease(this.ax,fx*weight,responseRate,dt)
      this.ay = ease(this.ay,fy*weight,responseRate,dt)
      this.vx += this.ax*dt
      this.vy += this.ay*dt
    }
    this.x += .5*(vx+this.vx)*dt
    this.y += .5*(vy+this.vy)*dt
    this.speed = Math.hypot(this.vx,this.vy)
    const depth = 1-.062*swim.burst+.018*Math.sin(this.time*1.42)
    this.scale = ease(this.scale, scale*depth, 4, dt)

    // Follow a nearby moving light loosely. Let the eyes settle on it only
    // after a pause, without changing the course of the drifting body.
    this.still = goal.moved || !goal.spot ? 0 : this.still+dt
    if (goal.spot) {
      const x = (goal.spot.x-this.displayX)/this.scale
      const y = (goal.spot.y-this.displayY)/this.scale
      const attention = 1-drift*(.8-.6*ramp(.22,.58,this.still))
      const tracking = 23-18*drift
      this.gazeX = ease(this.gazeX,clamp(x,-180,180),tracking,dt)
      this.gazeY = ease(this.gazeY,clamp(y,-180,180),tracking,dt)
      const close = (1-ramp(65,145,Math.hypot(x,y)))*(1-ramp(95,360,this.speed))
      this.focus = ease(this.focus,close*attention,tracking,dt)
    } else this.focus = ease(this.focus,0,13,dt)

    this.idle = goal.moved || distance>3 || this.speed>7 || Math.abs(turn)+Math.abs(tilt)>.08 || this.action ? 0 : this.idle+dt
    if (this.action==='wake') this.sleep = 1-ramp(.04,.35,this.progress)
    else if (this.idle>5) this.sleep = ramp(5,6.6,this.idle)
    else this.sleep = ease(this.sleep,0,10,dt)
    this.tail.advance(this,dt)
  }
}
