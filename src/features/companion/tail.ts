import type { Companion } from './motion.ts'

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
  private pitch = new Bend(1.16)
  private tuck = new Bend()
  private back = 0
  private settle?: number
  private readonly path = Array.from({length:links+1}, ():Point => [0,0,0])

  advance(cat: Companion, dt: number, angularVelocity: number) {
    const { time, stride, gait, run, action, progress } = cat
    this.back = mix(this.back,cat.backing ? 1 : 0,1-Math.exp(-12*dt))
    this.settle = mix(this.settle ?? cat.sit,cat.sit,1-Math.exp(-6*dt))
    const sway = .25*sin(time*3.05) + .12*sin(time*4.9)
    const balance = .62*Math.tanh(angularVelocity*.24)*(1-.36*cat.crouch)
    const step = (.18+.09*this.back)*gait*sin(stride-.5)
    // A pair of small flicks travels to the tip even when resting.
    const flick = Math.max(0,cos(time*2.25))**8*sin(time*18)
    const play = action==='pounce' ? sin(PI*progress) : 0
    this.base.advance(balance+step+sway*(1-.65*gait),25,dt)
    this.middle.advance(this.base.angle+.09*sin(time*3.4)+.14*flick,19,dt)
    this.tip.advance(this.middle.angle+.32*flick+.28*play,16,dt)
    this.pitch.advance(1.16 - .23*gait - .81*run + .14*this.back + .22*play-.76*cat.pawLift,18,dt)
    this.tuck.advance(cat.curl,action==='roll' ? 20 : 18,dt)
  }

  pose(cat: Companion, hips: Point, whirl: number, stagger: number) {
    const { time, stride, gait, run, sleep, fallen, spin } = cat
    const curl = Math.min(1,Math.max(0,this.tuck.angle))
    const rest = mix(this.settle ?? cat.sit,1,sleep)
    const tipWave = sin(time*3.3) + .45*sin(time*6.4)
    const extended = Math.min(1,spin*4)
    const chase = cat.action==='pounce' ? sin(PI*cat.progress) : 0
    let [x,y,z] = hips
    z -= 8
    const first = this.path[0]
    first[0] = x
    first[1] = y
    first[2] = z
    for (let i=1; i<=links; i++) {
      const u = (i-.5)/links
      const bend = (1-u)**2*this.base.angle + 2*u*(1-u)*this.middle.angle + u*u*this.tip.angle
      // Integrate the direction, not the position, to keep the tail the
      // same length as it uncurls from a hook into a running counterweight.
      const hook = (1.05+.38*sin(time*3.1-2*u)+.3*this.back)*(1-run)
      const tipCurl = (1-run)*(.52*cat.crouch+.14*this.back)*u**4
      const lift = this.pitch.angle + (u-.44)*hook + tipCurl + .16*gait*cos(stride-u*3)
        + .17*tipWave*u*u + .48*stagger*sin(PI*spin+time*9-u*3)
      const sway = bend + u*u*(.14*sin(time*4-u*3)+.26*chase)
      let dx = sin(sway), dy = sin(lift)*cos(sway), dz = -cos(lift)*cos(sway)

      // Sweep across the ground on sitting, then wrap along the flank.
      const sweep = mix(.91+.43*u+.15*sin(time*2.6-u*2), 1.32+2.46*u, sleep)
      const twitch = (1-.76*sleep)*(this.tip.angle-this.middle.angle)
      dx = mix(dx,sin(sweep+twitch),rest)
      // Limit the downward pull while the hips are still high.
      dy = mix(dy,.64*Math.tanh((3.5-y)*.36)+u**4*(.12+.24*tipWave+twitch),rest)
      dz = mix(dz,-cos(sweep+twitch),rest)
      // Sweep around the flank before tucking under the belly. Opposing
      // directions would otherwise cancel and flip the links mid-roll.
      dx = mix(dx,.28*cos(PI*u),curl) + .45*sin(PI*curl)
      const wrap = u*PI-.6
      dy = mix(dy,-cos(wrap),curl)
      dz = mix(dz,sin(wrap),curl)
      // Trail the hips through a fast spin and gradually straighten on exit.
      const arc = mix(.52,.43-2.17*u + .28*sin(PI*spin*6-u*3),extended)
      dx = mix(dx,sin(arc),whirl)
      dy = mix(dy,mix(1.25,.38+.27*sin(PI*spin*6-u*3),extended),whirl)
      dz = mix(dz,-cos(arc),whirl)
      dx = mix(dx,.08*sin(time*7-u*4),fallen)
      dy = mix(dy,.39-.69*u+.09*u*sin(time*7-u*4),fallen)
      dz = mix(dz,-1,fallen)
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
