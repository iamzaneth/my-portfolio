import type { Companion } from './motion.ts'

export const cameraTilt = .36
export const depthScale = Math.sin(cameraTilt)
export const groundOffset = 7
const tau = Math.PI * 2
const smooth = (v: number) => v*v*(3-2*v)
const limit = (v: number, max: number) => Math.max(-max, Math.min(max,v))

// Ground coordinates use screen X and unforeshortened depth. A paw keeps
// the same ground point through translation, rotation and scale changes.
class Paw {
  x = 0
  z = 0
  lift = 0
  planted = false
  groundX = 0
  groundZ = 0
  private startX = 0
  private startZ = 0
  private targetX = 0
  private targetZ = 0
  private phase = 0
  private swing = 1
  private height = 0
  private duration = .1
  private tracking = false
  private reverse = false

  update(cat: Companion, dt: number, side: number, front: boolean, phase: number,
    frequency: number, duty: number, forward: number, lateral: number, turning: number, moving: boolean) {
    const { yaw, scale, run, sit, sleep, crouch } = cat
    const c = Math.cos(yaw), s = Math.sin(yaw)
    const rootX = cat.x, rootZ = (cat.y - groundOffset*scale)/depthScale
    const folded = sit*(1-sleep)
    const restX = side * (9 + (front ? -3*folded : 3*folded))
    const restZ = front ? 17 - 5*folded + 15*sleep + 6*crouch : -16 - 3*crouch + 18*folded
    const dx = this.groundX-rootX, dz = this.groundZ-rootZ
    const lockedX = (c*dx - s*dz)/scale
    const lockedZ = (s*dx + c*dz)/scale
    const error = Math.hypot(lockedX-restX, lockedZ-restZ)
    // Reflect the clock about mid-stance when backing. Each supporting
    // foot stays down while the sequence changes from hind-first to fore-first.
    const changed = cat.backing !== this.reverse
    this.reverse = cat.backing
    if (this.reverse) phase = (1+duty-phase)%1
    const crossing = !changed && this.phase < duty && phase >= duty
    const wrapped = this.phase - phase > .5
    this.phase = phase
    if (changed && !this.planted) this.tracking = false

    // Start a new step in gait order. Release early on a sudden reversal
    // before the limb would have to stretch beyond its reach.
    if (this.planted && (moving ? crossing || error > 16 : error > 3.5)) {
      this.startX = restX + limit(lockedX-restX, 16)
      this.startZ = restZ + limit(lockedZ-restZ, 17)
      this.swing = 0
      this.height = moving ? 7+7*run + (front ? 1.5 : 0) + 2*Math.abs(turning)/8 : 3
      this.tracking = moving && crossing
      this.duration = moving ? (1-duty)/frequency : .15
      this.planted = false
    }

    if (!this.planted) {
      // Synchronize touchdown to the gait clock, including changes of pace.
      // Finish an interrupted step even if the body comes to a stop.
      if (this.tracking && moving) {
        const remaining = (1-phase)/frequency
        this.swing = wrapped ? 1 : this.swing + (1-this.swing)*dt/(remaining+dt)
      } else {
        this.tracking = false
        this.swing = Math.min(1, this.swing + dt/Math.min(.18,this.duration))
      }
      const t = smooth(this.swing)
      const lead = moving ? duty/(2*frequency) : 0
      // Predict the footprint at mid-stance along a circular arc. A linear
      // extrapolation makes the outside legs splay in a tight pivot.
      const vx = lateral + turning*restZ, vz = forward - turning*restX
      const angle = turning*lead
      const shiftX = Math.sin(angle)*restZ + (Math.cos(angle)-1)*restX
      const shiftZ = -Math.sin(angle)*restX + (Math.cos(angle)-1)*restZ
      const landX = restX + limit(lateral*lead+shiftX, 5+2*Math.min(1,Math.abs(turning)/3))
      const landZ = restZ + limit(forward*lead+shiftZ, 14)
      const blend = this.swing<.15 || this.height===0 ? 1 : 1-Math.exp(-dt*30)
      this.targetX += (landX-this.targetX)*blend
      this.targetZ += (landZ-this.targetZ)*blend
      // Match the ground's backward velocity at liftoff and touchdown.
      const tangent = this.swing*(1-this.swing)*(1-2*this.swing)
      this.x = this.startX + (this.targetX-this.startX)*t - limit(vx*this.duration,16)*tangent
      this.z = this.startZ + (this.targetZ-this.startZ)*t - limit(vz*this.duration,32)*tangent
      // Lift clear early, then reach out with the toes before contact.
      const arc = this.swing + .27*this.swing*(1-this.swing)
      this.lift = this.height * 16*(arc*(1-arc))**2
      if (this.swing === 1) {
        this.lift = 0
        this.groundX = rootX + scale*(c*this.x+s*this.z)
        this.groundZ = rootZ + scale*(c*this.z-s*this.x)
        this.planted = true
      }
    } else {
      this.x = lockedX
      this.z = lockedZ
    }
  }
}

export class Footwork {
  paws = Array.from({ length:4 }, () => new Paw())
  ready = false
  reset() {
    this.ready = false
    this.paws = Array.from({ length:4 }, () => new Paw())
  }

  advance(cat: Companion, dt: number, vx: number, vz: number, turnRate: number) {
    const c = Math.cos(cat.yaw), s = Math.sin(cat.yaw)
    const forward = s*vx + c*vz, lateral = c*vx - s*vz
    const speed = Math.hypot(vx,vz,turnRate*20)
    const moving = speed > 4
    const walk = Math.min(3.3, Math.max(1/.72, speed/47 + .46))
    const frequency = walk + (1/.44-walk)*cat.run
    // A gallop gathers the two front feet, followed by the hind pair.
    // Shorten contact as speed rises to make room for the flight phase.
    const duty = Math.min(.61 - .22*cat.run, 26*frequency/Math.max(1,speed))
    if (moving) cat.stride = (cat.stride + (cat.backing ? -1 : 1)*frequency*dt*tau + tau)%tau
    for (let i=0; i<4; i++) {
      const side = i<2 ? -1 : 1
      const front = i%2 === 1
      const phase = (cat.stride/tau + (side > 0 ? .5-.42*cat.run : 0) + (front ? 0 : .25+.21*cat.run))%1
      this.paws[i].update(cat,dt,side,front,phase,frequency,duty,forward,lateral,turnRate,moving)
    }
    this.ready = true
  }
}
