import { clamp, ease, ramp } from '../spatialMath.ts'

const strokeDuration = 1.45

// Offsets from the shoulder or hip, in the cat's frame (+Y up, +Z forward).
// One paired stroke propels the cat into a much longer, relaxed glide.
export class Swim {
  paws = Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0 }))
  effort = 0
  burst = 0
  gather = 0
  glide = 0
  coast = 0
  brake = 0
  kick = 0
  thrust = 1
  private elapsed = strokeDuration
  private rear = 0

  advance(dt: number, time: number, speed: number, turn: number, braking: number, pushOff: boolean) {
    // Charge only when another impulse is needed. A completed stroke has
    // a minimum coast time, independent of frame rate and pointer speed.
    if (this.elapsed>=strokeDuration && pushOff) this.elapsed = 0
    const t = this.elapsed = Math.min(strokeDuration,this.elapsed+dt)
    // Fold slowly, reach with the forepaws, then drive the hips through
    // the last part of the push in a single short extension.
    const sweep = ramp(0,.19,t)*(1-ramp(.205,.285,t))
    this.gather = ramp(0,.21,t)*(1-ramp(.23,.315,t))
    this.kick = ramp(.21,.265,t)*(1-ramp(.265,.365,t))
    this.thrust = ramp(.21,.265,t)
    this.coast = ramp(.23,.325,t)*(1-ramp(1.04,strokeDuration,t))
    this.effort = ease(this.effort,Math.max(this.gather,ramp(8,120,speed)),7,dt)
    this.burst = ease(this.burst,ramp(115,570,speed),7,dt)
    // Let the body remain long even as the flight controller slows it down.
    this.brake = ease(this.brake,ramp(55,560,braking)*(1-.76*this.coast),10,dt)
    const reach = Math.max(this.coast,.27+.73*ramp(5,165,speed))*(1-.24*this.brake)
    this.glide = ease(this.glide,reach,reach>this.glide ? 13 : 3.8,dt)
    this.glide = Math.max(this.glide,this.coast)
    this.rear = Math.max(this.coast,ease(this.rear,this.glide*(1-.7*this.gather),8,dt))

    const wave = Math.sin(time*2.18)
    for (let i=0; i<4; i++) {
      const paw = this.paws[i], front = i%2===1, side = i<2 ? -1 : 1
      const drift = Math.sin(time*1.65+side*.46+(front ? 0 : 1.6))
      const spread = front ? 2+7*sweep+7*this.brake : 2+4*this.gather
      paw.x = side*(spread+1.6*drift) + clamp(turn*.6,-3,3)
      if (front) {
        paw.y = -15 - 6*sweep + 3*this.coast + 2.2*wave + 2*side
        paw.z = (21+17*this.glide+2*this.coast)*(1-.92*sweep) - 5*this.brake + 2*side + 1.8*drift
      } else {
        paw.y = -11 + 4*this.rear - 8*this.gather + 3.3*drift - 3*side
        paw.z = -(21+12*this.rear)*(1-.94*this.gather) - 5*this.kick - 2*side
      }
    }
  }
}
