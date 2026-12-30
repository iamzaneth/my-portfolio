import type { Companion } from './companion.ts'
import { clamp, ease, matrix, multiplyMatrix, quaternion, ramp } from '../spatialMath.ts'

type Point = [number, number, number]
const { sin, cos, tanh } = Math

// The chest steers and banks first. The pelvis retains the previous course
// briefly, bending the two halves of the spine around the waist.
export class Spine {
  bank = 0
  swingX = 0
  swingY = 0
  private hipBank = 0
  private yawLag = 0
  private pitchLag = 0
  private local = new Float32Array(16)
  root = new Float32Array(16)
  chest = new Float32Array(16)
  pelvis = new Float32Array(16)
  shoulders: Point = [0,0,0]
  hips: Point = [0,0,0]
  waist: Point = [0,0,0]

  advance(cat: Companion, dt: number, angular: number) {
    // Outward acceleration in the screen plane, with +Y pointing up.
    // Keep some deflection after the shoulders straighten.
    const amount = angular/Math.max(4100,cat.speed*Math.abs(angular))
    const response = 3.8+7*ramp(0,5,Math.abs(angular))
    this.swingX = ease(this.swingX,cat.vy*amount,response,dt)
    this.swingY = ease(this.swingY,cat.vx*amount,response,dt)
    const lean = -.08*cat.turning + .04*cat.tiltRate + .38*cat.slip
    this.bank = ease(this.bank,clamp(lean,-.56,.56),12,dt)
    this.hipBank = ease(this.hipBank,.72*this.bank,4.2,dt)
    this.yawLag = ease(this.yawLag,.52*tanh(.23*cat.turning)-.17*cat.slip,10,dt)
    this.pitchLag = ease(this.pitchLag,.4*tanh(.24*cat.tiltRate),9,dt)
  }

  // Both renderers use the same shoulder and hip frames, including the
  // paws and tail. Sampling a pose never advances the simulation.
  pose(cat: Companion) {
    const { time, swim, sleep, sway, strike, pawLift } = cat
    const { gather, glide, brake, effort } = swim
    const wave = time*2.18
    const breath = sin(time*2.8)*(1-.7*effort)
    const reach = glide*(1-.9*gather)
    const tuck = Math.max(.84*sleep,.48*cat.affection)
    const climb = ramp(.44,1.08,-cat.pitch)
    const pitch = .88*cat.pitch + .04 - .14*reach*(1-climb) - .22*brake + .068*sin(time*1.9)
      + .12*gather - .16*cat.yawn + .15*strike - .13*pawLift
    // Keep the ears visible on a vertical dive and limit the total bank.
    const flank = -.6*cat.pitch*ramp(.64,1.18,Math.abs(cat.pitch))
    const roll = clamp(flank+.09*sin(time*1.54)+sway+.32*this.bank,-.8,.8)
    matrix(this.chest,quaternion(0,cat.yaw+.25*sway))
    matrix(this.local,quaternion(pitch,0,roll))
    multiplyMatrix(this.chest,this.local,this.root)

    const lead = .24*tanh(.21*cat.turning)-.1*cat.slip+.04*sin(wave)
    const trail = this.yawLag-.04*sin(wave-1.55)
    const dive = .18*tanh(.22*cat.tiltRate)
    const lift = this.pitchLag
    const length = (16.5+3*reach-5*gather+1.4*cat.stretch+2*strike)*(1-tuck)+7*tuck
    // Offset the waist opposite the bend to keep the ribcage near the
    // centre of mass. Each segment has a fixed length during a turn.
    const { waist, shoulders, hips } = this
    waist[0] = -.25*length*(sin(lead)+sin(trail))
    waist[1] = 6.5*gather+4*tuck+2*sin(wave-.8)+.25*length*(sin(dive)+sin(lift))
    // Rebuild the neutral depth before applying this frame's swing.
    waist[2] = 0
    shoulders[0] = waist[0]+length*sin(lead)
    shoulders[1] = 2+1.8*sin(wave)+breath-2*strike+2*brake-length*sin(dive)
    shoulders[2] = length*cos(lead)*cos(dive)
    hips[0] = waist[0]+length*sin(trail)
    hips[1] = -1+2.4*sin(wave-1.55)+3*tuck+2*swim.kick-length*sin(lift)
    hips[2] = -length*cos(trail)*cos(lift)

    // Transform the swing back to local space before moving the hips.
    for (let i=0; i<3; i++) {
      const offset = this.root[4*i]*this.swingX + this.root[4*i+1]*this.swingY
      waist[i] += 3.5*offset
      hips[i] += 12*offset
    }

    const chestBank = .78*this.bank+(.24*pawLift-.17*strike)*cat.paw+.045*sin(wave)
    const rearBank = this.hipBank-.32*this.bank+.04*sin(wave-1.55)
    matrix(this.local,quaternion(dive,lead,clamp(chestBank,-.85-roll,.85-roll)),...shoulders)
    multiplyMatrix(this.root,this.local,this.chest)
    matrix(this.local,quaternion(-lift,-trail,clamp(rearBank,-.85-roll,.85-roll)),...hips)
    multiplyMatrix(this.root,this.local,this.pelvis)
    return { reach, tuck, climb, pitch, breath }
  }
}
