import { clamp, matrix, multiplyMatrix, quaternion, ramp } from '../spatialMath.ts'
import type { Companion } from '../simulation/companion.ts'

type Point = [number, number, number]
type Mesh = (transform: Float32Array, color: number, emission: number, taper: number, softness: number, capsule?: boolean) => void
const { sin, cos, PI } = Math
export const coat = 0x101023
const lavender = 0x625f91, gold = 0xffdc87
const blend = (a: number, b: number, t: number) => a + (b-a)*t

// Local +Y is up and +Z points towards the nose. Rotate around the ribcage.
export function createRig() {
  return {
    local: new Float32Array(16),
    world: new Float32Array(16), joints: [] as Float32Array[],
  }
}

export function poseOrbit(cat: Companion, lookX: number, lookY: number, mesh: Mesh, rig: ReturnType<typeof createRig>) {
  const { local, world, joints } = rig
  let index = 0
  function joint(parent: Float32Array, [x,y,z]: Point, pitch = 0, yaw = 0, roll = 0) {
    const output = joints[index++] ??= new Float32Array(16)
    matrix(local, quaternion(pitch,yaw,roll), x,y,z)
    return multiplyMatrix(parent, local, output)
  }
  const { time, swim, progress, action, sleep } = cat
  const { gather } = swim
  const { stretch, adrift, sway, dizzy } = cat
  const { strike, pawLift: liftPaw } = cat
  const meow = action==='meow' ? ramp(.05,.24,progress)*(1-ramp(.6,.86,progress)) : 0
  const love = cat.affection
  const { reach, tuck, climb, pitch, breath } = cat.spine.pose(cat)
  const { root, shoulders, waist, hips, chest, pelvis } = cat.spine
  function shape(parent: Float32Array, [x,y,z]: Point, [w,h,d]: Point, color: number,
    pitch = 0, roll = 0, glow = 0, taper = 0, softness = 0) {
    matrix(local, quaternion(pitch,0,roll), x,y,z,w,h,d)
    mesh(multiplyMatrix(parent, local, world), color, glow, taper, softness)
  }
  function bone(parent: Float32Array, a: Point, b: Point, radius: number, color: number, softness = 0) {
    const x = b[0]-a[0], y = b[1]-a[1], z = b[2]-a[2]
    const length = Math.hypot(x,y,z) || 1
    shape(parent, [a[0]+x/2, a[1]+y/2, a[2]+z/2], [radius,length/2+radius*.75,radius],
      color, Math.atan2(z,y), -Math.asin(clamp(x/length,-1,1)), 0, 0, softness)
  }

  // Sweep a round section along each limb. The two sections overlap at
  // the bend without pinching the shin or creating a bulb at the toe.
  function limb(parent: Float32Array, a: Point, b: Point, radius: number, taper: number, softness: number) {
    const x = b[0]-a[0], y = b[1]-a[1], z = b[2]-a[2]
    const length = Math.hypot(x,y,z) || 1
    const rotation = quaternion(Math.atan2(z,y),0,-Math.asin(clamp(x/length,-1,1)))
    matrix(local,rotation,a[0]+x/2,a[1]+y/2,a[2]+z/2,radius,length/2+radius,radius)
    mesh(multiplyMatrix(parent,local,world),coat,0,taper,softness,true)
  }

  bone(root,hips,waist,15.6,coat,6)
  bone(root,waist,shoulders,15.5,coat,6)
  shape(pelvis,[0,0,0],[16.5,15.7,17],coat,0,0,0,0,7)
  shape(chest,[0,0,0],[15,16.5,15],coat,0,0,0,0,7)

  for (const side of [-1,1]) {
    for (const front of [false,true]) {
      const paw = swim.paws[(side>0 ? 2 : 0)+(front ? 1 : 0)]
      const swat = front && (cat.paw===side || cat.paw===0)
      const parent = front ? chest : pelvis
      const anchor = front ? shoulders : hips
      const start: Point = [side*9,0,0]
      const foot: Point = [start[0]+paw.x,paw.y,paw.z]
      if (front) {
        // In a steep climb, sweep around the face on the way forward.
        foot[0] += side*10*climb
        foot[1] -= 4*climb
        foot[2] -= 17*climb*reach
        foot[2] = blend(foot[2],48-anchor[2],stretch)
        foot[1] = blend(foot[1],-10-anchor[1],stretch)
        foot[0] = blend(foot[0],side*10,stretch)
      } else {
        const extend = action==='wake' ? stretch : .7*liftPaw
        foot[2] = blend(foot[2],-45-anchor[2],extend)
        foot[1] = blend(foot[1],-10-anchor[1],extend)
      }
      if (swat && action==='pounce') {
        foot[0] = blend(blend(foot[0],side*30,liftPaw),side*(cat.paw===0 ? 7 : 3),strike)
        foot[1] = blend(blend(foot[1],12-anchor[1],liftPaw),-4-anchor[1],strike)
        foot[2] = blend(blend(foot[2],23-anchor[2],liftPaw),51-anchor[2],strike)
      }
      foot[0] = blend(foot[0],side*8,tuck)
      foot[1] = blend(foot[1],-18-anchor[1],tuck)
      foot[2] = blend(foot[2],(front ? 6 : -8)-anchor[2],tuck)
      if (adrift) {
        foot[0] = blend(foot[0],side*21,adrift)
        foot[1] = blend(foot[1],-22+side*6*sway-anchor[1],adrift)
        foot[2] = blend(foot[2],(front ? 27 : -27)-anchor[2],adrift)
      }
      // Elbows and knees fold in opposite directions as the limbs retract.
      const extension = Math.hypot(foot[1]-start[1],foot[2]-start[2])
      const bend = clamp(15-extension*.42,1.5,10)*(1-.6*adrift)
      const knee: Point = [
        blend(start[0],foot[0],.48) + (front ? 0 : side*1.5),
        blend(start[1],foot[1],.48) - bend*.45,
        blend(start[2],foot[2],.5) + (front ? -bend : bend),
      ]
      limb(parent,start,knee,front ? 7.05 : 7.65,front ? .12 : .21,3.5)
      limb(parent,knee,foot,6.35,.055,1.65)
      shape(parent,[foot[0],foot[1],foot[2]+.8],[6,5.5,6.3],coat,0,0,0,0,1)
    }
  }

  const tail = cat.tail.pose(cat)
  for (let i=1; i<tail.length; i++) {
    const u = i/(tail.length-1)
    bone(pelvis,tail[i-1],tail[i],3.4-1.48*u,coat,2.2)
  }

  const headY = blend(16-5*reach-4*stretch-2*strike-4*adrift-3*gather+3*meow,4-shoulders[1],tuck)
  const neck = joint(chest,[0,5,5],.36)
  shape(neck,[0,0,0],[14,1.3,14.5],lavender,0,0,.35)
  shape(neck,[0,-2,14.8],[2,2.2,2],gold,0,0,.55)
  // Aim from the skull rather than the centre of the body. The chest's
  // transposed rotation converts the screen-space sightline to neck space.
  const skull: Point = [cat.glance*4,headY,12+3*reach+3*strike-3*tuck]
  // In a steep ascent or dive, compensate for the body's bank in both
  // axes. Keep the eyes visible even while the spine is almost vertical.
  const vertical = ramp(.62,1.14,Math.abs(cat.pitch))*(1-cat.focus)
  const dx = blend(cat.gazeX - (chest[12]+chest[0]*skull[0]+chest[4]*skull[1]+chest[8]*skull[2]),25*sin(cat.yaw),vertical)
  const dy = blend(-cat.gazeY - (chest[13]+chest[1]*skull[0]+chest[5]*skull[1]+chest[9]*skull[2]),-24*sin(cat.pitch),vertical)
  const depth = 50
  const localX = chest[0]*dx+chest[1]*dy+chest[2]*depth
  const localY = chest[4]*dx+chest[5]*dy+chest[6]*depth
  const localZ = chest[8]*dx+chest[9]*dy+chest[10]*depth
  const focus = (cat.focus+vertical)*(1-sleep)*(1-adrift)*(1-love)
  const aimYaw = clamp(Math.atan2(localX,Math.hypot(localY,localZ)),-1.16,1.16)
  const aimPitch = clamp(Math.atan2(-localY,Math.max(1,localZ)),-.8,.8)
  const neckPitch = blend(-.08-.72*pitch+.65*cat.nod+.15*lookY,aimPitch,focus)
  // Ease the head back towards the camera as the shoulders swing past.
  const lead = 1-.7*ramp(.06,.44,cat.glance*cat.yaw)
  const neckYaw = blend((.53*cat.glance+lookX*.16)*lead-.36*cat.yaw,aimYaw,focus)
  const head = joint(chest,skull,
    blend(neckPitch-.22*liftPaw-.36*meow-.26*cat.yawn+.87*tuck,.32,adrift),
    blend(neckYaw+.42*sleep-.28*sway,-.14,adrift),
    -.55*cat.spine.bank + .04*breath + .23*love*sin(4*PI*progress) - .14*sleep-.4*sway)
  shape(head,[0,0,0],[22.1,20.8,19.3],coat,0,0,0,0,5)
  const open = (1-sleep)*(1-ramp(.15,.55,love))*(1-.94*cat.yawn)*blend(cat.blink,1,action==='pounce'?1:dizzy)
  for (const side of [-1,1]) {
    const twitch = .22*Math.max(0,sin(3*time+side))**18
    const ear = joint(head,[side*11.5,17-4*adrift,0],-.1+.31*adrift-.2*gather,0,-side*(.07 + twitch + .4*sleep+.1*gather))
    shape(ear,[0,0,0],[9.8,19,7.6],coat,0,0,0,.56,4.2)
    shape(ear,[0,2,3.5],[5.1,9.4,2.9],0x38304d,0,0,.2,.64)
    const eye = joint(head,[side*8.8,-1.4,16.9],0,side*.37)
    const pupilX = blend(lookX*.6,1.24*Math.tanh(dx/25),focus)
    const pupilY = .98*Math.tanh(dy/24)*focus*open
    if (open > .14) {
      const regular = 1-dizzy
      if (regular>.01) {
        shape(eye,[0,0,0],[5.5,5.75*open*regular,1.5],0xffc442,0,0,.94)
        shape(eye,[pupilX,pupilY,.95],[4.05,4.45*open*regular,1.15],0x090913,0,0,.94)
        shape(eye,[pupilX-1.45,pupilY+2.1*open,2.1],[.62,.68*open*regular,.38],0xfff0bd,0,0,.95)
      }
      if (dizzy>.01) {
        let previous: Point = [0,0,2.1]
        for (let i=1;i<=22;i++) {
          const a = i*.57+progress*16
          const r = i*.28*dizzy
          const next: Point = [r*cos(a),r*sin(a)*open,2.1]
          bone(eye,previous,next,.78*dizzy,0xffc346)
          previous = next
        }
      }
    } else {
      // The lids curve up when purring and gently down when dozing.
      const arc = 3.2*love-1.2
      bone(eye,[-4.6,0,1.2],[-1.6,arc,1.7],.72,gold)
      bone(eye,[-1.6,arc,1.7],[1.6,arc,1.7],.72,gold)
      bone(eye,[1.6,arc,1.7],[4.6,0,1.2],.72,gold)
    }
    shape(head,[side*3,-6,17],[4.9,3.8,2.6],coat,0,0,0,0,2)
  }
  shape(head,[0,-5.2,19.5],[1.9,1.05,.92],0x95698e,0,0,.52)
  const mouth = Math.max(meow,cat.yawn)
  if (mouth>.05) shape(head,[0,-9,18],[4,5*mouth,1.7],0xf884ac,0,0,.4)
}
