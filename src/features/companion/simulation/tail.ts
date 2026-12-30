import type { Companion } from './companion.ts'

type Point = [number, number, number]
const { sin, cos, PI } = Math
const mix = (a: number, b: number, weight: number) => a+(b-a)*weight
const links = 20
const linkLength = 52/links

// Each segment follows the preceding one. The base reacts immediately to
// balance the pelvis, while the tip passes it and settles after a reversal.
class Bend {
  angle = 0
  velocity = 0

  constructor(initial=0) { this.angle = initial }

  advance(target: number, frequency: number, dt: number) {
    const torque = (target-this.angle)*frequency*frequency - 1.34*frequency*this.velocity
    this.velocity += torque*dt
    this.angle += this.velocity*dt
  }
}

export class Tail {
  private base = new Bend()
  private middle = new Bend()
  private tip = new Bend()
  private pitch = new Bend(.28)
  private pitchTip = new Bend(.28)
  private tuck = new Bend()
  private swingX = new Bend()
  private swingY = new Bend()
  private readonly path = Array.from({length:links+1}, ():Point => [0,0,0])

  advance(cat: Companion, dt: number) {
    const { time, swim } = cat
    const sway = (.28-.16*swim.effort)*sin(time*2.3)
    const flick = Math.max(0,cos(time*1.45))**8*sin(time*13)
    // On a fast bend the inertial sweep takes over from the small local
    // counterbalance, keeping the tail clear of the trailing paws.
    const sweep = Math.hypot(cat.spine.swingX,cat.spine.swingY)
    const bend = (.5*Math.tanh(cat.turning*.22) - .25*cat.slip)*(1-.72*sweep)
    this.base.advance(bend+sway,21,dt)
    this.middle.advance(this.base.angle+.13*sin(time*2.8),14,dt)
    this.tip.advance(this.middle.angle+.27*flick,10,dt)
    // A dive lifts the hips first. The tip stays on the previous trajectory.
    const lift = .31-.13*swim.glide-.48*Math.tanh(cat.tiltRate*.26)+.18*sin(time*2.18-2.2)
    this.pitch.advance(lift+.16*swim.gather+.38*swim.brake-.18*cat.pawLift,16,dt)
    this.pitchTip.advance(this.pitch.angle+.23*sin(time*2.6),9,dt)
    this.tuck.advance(Math.max(.18*swim.gather,.46*cat.affection),20,dt)
    // Store the tip's momentum in screen space so it trails the pelvis
    // through a reversal and is the last part to settle.
    this.swingX.advance(cat.spine.swingX,12,dt)
    this.swingY.advance(cat.spine.swingY,12,dt)
  }

  pose(cat: Companion) {
    const { time, swim, sleep, adrift } = cat
    const { pelvis } = cat.spine
    const spread = .68*Math.hypot(cat.spine.swingX,cat.spine.swingY)*(1-sleep)
    const curl = Math.min(1,Math.max(0,this.tuck.angle))
    const chase = cat.action==='pounce' ? sin(2*PI*cat.progress) : cat.stretch*.52
    let x = 0, y = 0, z = -7
    const first = this.path[0]
    first[0] = x
    first[1] = y
    first[2] = z
    for (let i=1; i<=links; i++) {
      const u = (i-.5)/links
      const bend = (1-u)**2*this.base.angle + 2*u*(1-u)*this.middle.angle + u*u*this.tip.angle
      // Integrate the tangent so turns and travelling waves preserve length.
      const hook = (.58-.36*swim.glide)*u*u
      const wave = sin(time*2.18-2.2-u*4.7)*(.21+.12*swim.effort)
      const lift = mix(this.pitch.angle,this.pitchTip.angle,u)+hook+wave
      const sway = bend + u*u*(.19*sin(time*3.7-u*3)+.26*chase)
      let dx = sin(sway), dy = sin(lift)*cos(sway), dz = -cos(lift)*cos(sway)
      // Wrap the tail under the floating body when dozing.
      const sweep = .38+2.6*u
      dx = mix(dx,.36*sin(sweep),sleep)
      dy = mix(dy,-sin(sweep),sleep)
      dz = mix(dz,-cos(sweep),sleep)
      // Sweep around the flank as the body tucks.
      dx = mix(dx,.28*cos(PI*u),curl) + .45*sin(PI*curl)
      const wrap = u*PI-.6
      dy = mix(dy,-cos(wrap),curl)
      dz = mix(dz,sin(wrap),curl)
      dx = mix(dx,.08*sin(time*7-u*4),adrift)
      dy = mix(dy,.39-.69*u+.09*u*sin(time*7-u*4),adrift)
      dz = mix(dz,-1,adrift)
      // The free end sweeps farther than the base, preserving link length.
      const swing = (.22+.86*u)*(1-sleep)
      const sx = swing*mix(cat.spine.swingX,this.swingX.angle,u)
      const sy = swing*mix(cat.spine.swingY,this.swingY.angle,u)
      dx += pelvis[0]*sx+pelvis[1]*sy
      dy += pelvis[4]*sx+pelvis[5]*sy
      dz += pelvis[8]*sx+pelvis[9]*sy
      // The stronger the swing, the closer the tail stays to the plane
      // of flight, even while the hips are rotating out of that plane.
      const depth = spread*(pelvis[2]*dx+pelvis[6]*dy+pelvis[10]*dz)
      dx -= pelvis[2]*depth
      dy -= pelvis[6]*depth
      dz -= pelvis[10]*depth
      const length = linkLength/Math.max(.001,Math.hypot(dx,dy,dz))
      x += dx*length
      y += dy*length
      z += dz*length
      const point = this.path[i]
      point[0] = x
      point[1] = y
      point[2] = z
    }
    return this.path
  }
}
