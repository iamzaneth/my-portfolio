import { matrix, multiplyMatrix, quaternion } from './spatialMath.ts'
import { clamp, ramp, type Companion } from './motion.ts'
import { cameraTilt } from './footwork.ts'

type Point = [number, number, number]
type Mesh = (transform: Float32Array, color: number, emission: number, taper: number, softness: number, capsule?: boolean) => void
const { sin, cos, PI } = Math
export const coat = 0x101023
const lavender = 0x625f91, gold = 0xffdc87
const blend = (a: number, b: number, t: number) => a + (b-a)*t

// Local axes: +Y up, +Z towards the nose. The camera looks down on the
// ground plane, so a planted paw is visible even when the cat faces away.
const camera = matrix(new Float32Array(16), quaternion(cameraTilt))

export function createRig() {
  return { local: new Float32Array(16), world: new Float32Array(16), joints: [] as Float32Array[] }
}

export function poseOrbit(cat: Companion, lookX: number, lookY: number, mesh: Mesh, rig: ReturnType<typeof createRig>) {
  const { local, world, joints } = rig
  let index = 0
  function joint(parent: Float32Array, [x,y,z]: Point, pitch = 0, yaw = 0, roll = 0) {
    const output = joints[index++] ??= new Float32Array(16)
    matrix(local, quaternion(pitch,yaw,roll), x,y,z)
    return multiplyMatrix(parent, local, output)
  }
  const { time, run, gait, crouch, stride, progress, action, sleep } = cat
  const sit = cat.sit * (1-sleep)
  const { stretch, curl, fallen, spin, dizzy } = cat
  const fall = action==='fall' ? progress : 0
  const coil = ramp(0,.037,fall)*(1-ramp(.037,.095,fall))
  const whirl = ramp(.087,.145,fall)*(1-ramp(.365,.46,fall))
  const stagger = ramp(.37,.44,fall)*(1-ramp(.57,.64,fall))
  const wobble = stagger*sin((fall-.44)*PI*14)
  const landing = ramp(.623,.65,fall)*(1-ramp(.65,.71,fall))
  const rise = ramp(.88,.946,fall)*(1-ramp(.946,1,fall))
  const dazed = ramp(.89,.928,fall)*(1-ramp(.97,1,fall))
  const play = sin(PI * progress)
  const { strike, pawLift: liftPaw } = cat
  const meow = action==='meow' ? ramp(.05,.24,progress)*(1-ramp(.6,.86,progress)) : 0
  const love = action === 'purr' ? play : 0
  const tumble = cat.somersault
  const spring = action==='roll' ? ramp(0,.12,progress)*(1-ramp(.12,.24,progress)) : 0
  const rebound = action==='roll' ? ramp(.76,.9,progress)*(1-ramp(.9,1,progress)) : 0
  const breath = sin(time*2.8) * (1-gait)
  const step = sin(stride)
  const bounce = gait * (2.6 + 3*run) * (step*step-.35)
  const gather = cat.paw===0 ? liftPaw : 0
  const leap = 8*gather
  const hop = whirl*(1+2*sin(PI*spin*3)**2) + 4*rise
  const heading = cat.yaw+.54*wobble - .84*gather*sin(cat.yaw)
  // Lift the shoulders clear of the floor as the tucked head rolls under.
  const vault = curl*(2+12*Math.max(0,sin(tumble))**2) - 4*spring - 3*rebound
  const pivot = joint(camera,[0,30+leap-5*fallen+vault+hop-2*landing,0],0,heading,0)
  const roll = 3.02*fallen + .14*landing - .12*rise + .24*wobble + .12*whirl + .11*liftPaw*cat.paw
  const root = joint(joint(pivot,[0,0,0],tumble+.09*whirl*cos(PI*6*spin),0,roll),[0,-30,0])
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
  function limb(a: Point, b: Point, radius: number, taper: number, softness: number) {
    const x = b[0]-a[0], y = b[1]-a[1], z = b[2]-a[2]
    const length = Math.hypot(x,y,z) || 1
    const rotation = quaternion(Math.atan2(z,y),0,-Math.asin(clamp(x/length,-1,1)))
    matrix(local,rotation,a[0]+x/2,a[1]+y/2,a[2]+z/2,radius,length/2+radius,radius)
    mesh(multiplyMatrix(root,local,world),coat,0,taper,softness,true)
  }

  const bound = run*sin(stride+.8)*4
  const hipY = blend(35 - 22*sit - 3*crouch - 23*sleep + bounce - 4*liftPaw-12*gather-3*whirl-7*coil-6*run+bound,32,curl)
  const shoulderY = blend(37 - 2*sit - 4*crouch - 25*sleep + bounce + breath - 15*strike + 3*liftPaw-8*run-bound
    -9*whirl-7*stagger-5*rise-7*coil,12,stretch)
  const length = blend(15.5 + 1.5*crouch + 4*run*cos(stride) - 7.5*sit+4.5*fallen+6*coil-7*gather,7,curl)
  const lean = clamp(cat.turning/5,-1,1)
  const hips: Point = [step*gait*1.6-lean*2,hipY,-length-4*sit]
  const shoulders: Point = [-step*gait*1.6+lean*2,blend(shoulderY,34,curl),length]
  bone(root, hips, shoulders, 15.8, coat, 7)
  shape(root,hips,[16.5,15.7,17],coat,0,0,0,0,7)
  shape(root,shoulders,[15,16.5,15],coat,0,0,0,0,7)

  for (const side of [-1,1]) {
    for (const front of [false,true]) {
      const paw = cat.feet.ready ? cat.feet.paws[(side>0 ? 2 : 0)+(front ? 1 : 0)] : null
      const swat = front && (cat.paw === side || cat.paw === 0)
      const anchor = front ? shoulders : hips
      const start: Point = [anchor[0]+side*9,anchor[1],anchor[2]]
      const foot: Point = [
        paw?.x ?? side*(9 + (front ? 0 : 5*sit)),
        5.8 + (paw?.lift ?? 0),
        paw?.z ?? (front ? 17 + sleep*15 : -16 + sit*18),
      ]
      if (front) foot[2] = blend(foot[2],49,stretch)
      if (swat && action==='pounce') {
        // Open the paws to either side of the face, even in profile.
        // The landing returns to the ground plane directly over the spot.
        const spread = side*(cat.paw===0 ? 32 : 36)
        const out = cos(heading)*spread - sin(heading)*17
        const ahead = sin(heading)*spread + cos(heading)*17
        foot[0] = blend(blend(foot[0],out,liftPaw),side*(cat.paw===0 ? 6 : 1),strike)
        foot[1] = blend(blend(foot[1],54,liftPaw),5,strike)
        foot[2] = blend(blend(foot[2],ahead,liftPaw),44,strike)
      } else if (!front) {
        foot[0] = blend(foot[0],side*8,gather)
        foot[1] = blend(foot[1],13,gather)
        foot[2] = blend(foot[2],-5,gather)
      }
      foot[0] = blend(foot[0],side*8,curl)
      foot[1] = blend(foot[1],11,curl)
      foot[2] = blend(foot[2],front ? 6 : -8,curl)
      if (action==='fall') {
        const kick = sin(fall*PI*11+side*1.8+(front?0:2))
        const push = sin(PI*spin*6+side*(front ? 1 : -1))
        foot[0] = blend(foot[0],side*(18+4*push),whirl)
        foot[0] = blend(foot[0],side*10,fallen)
        foot[1] = blend(foot[1],8+6*push,whirl)
        foot[2] = blend(foot[2],(front?1:-1)*(19+7*sin(PI*spin*6)*side),whirl)
        foot[2] += (front ? 13 : -13)*coil
        foot[1] += stagger*Math.max(0,side*wobble)*(front?10:6)
        foot[1] = blend(foot[1],-3+side+1.7*kick+4*landing,fallen)
        foot[2] = blend(foot[2],(front?16:-16)-3*side+1.3*kick,fallen)
      }
      // Bend the elbows back and knees forward as the belly approaches the ground.
      const extension = Math.hypot(foot[1]-start[1],foot[2]-start[2])
      const bend = clamp(14-extension*.37,1.5,10)*(1-.6*fallen)
      const knee: Point = [blend(start[0],foot[0],.48) + (front ? 0 : side*1.5), blend(start[1],foot[1],.48) - (swat ? 4*liftPaw : 0),
        blend(start[2],foot[2],.5) + (front ? -bend : bend)]
      limb(start,knee,front ? 7.05 : 7.65,front ? .12 : .21,3.5)
      limb(knee,foot,6.35,.055,1.65)
      shape(root,[foot[0],foot[1],foot[2]+.8],[6,5.5,6.3],coat,0,0,0,0,1)
    }
  }

  const tail = cat.tail.pose(cat,hips,whirl,stagger)
  for (let i=1; i<tail.length; i++) {
    const u = i/(tail.length-1)
    bone(root,tail[i-1],tail[i],3.4-1.48*u,coat,2.2)
  }

  const headY = blend(blend(shoulderY + 19 + 5*sit - 1.2*crouch - 11*sleep - 11*stretch-5*run-3*strike
    -4*whirl - stagger*(6+8*wobble),26,curl),26,fallen)
  const neck = joint(root,[shoulders[0],shoulders[1]+5,length+4],.2)
  shape(neck,[0,0,0],[14,1.3,14.5],lavender,0,0,.35)
  shape(neck,[0,-2,14.8],[2,2.2,2],gold,0,0,.55)
  // Let the head lead a change of direction and counterbalance the shoulders.
  const bank = .028*breath + .04*gait*step - .12*lean - .15*cat.paw*liftPaw
  const head = joint(root,[shoulders[0],headY,length+10-9*sit+4*strike-5*curl+6*fallen],
    blend(-.20 + lookY*(.26+.08*gait) + .23*strike - .17*liftPaw - .36*meow + 1.2*curl + .19*stagger,.84,fallen),
    blend(cat.glance + lookX*.16 + (.13*crouch-.5*sit-.46*liftPaw)*sin(heading) + .56*sleep + .22*wobble+.16*stagger,-1.06,fallen),
    bank + .23*love*sin(4*PI*progress) - .05*sleep-.28*whirl+.25*wobble-.04*fallen)
  shape(head,[0,0,0],[22.1,20.8,19.3],coat,0,0,0,0,5)
  const blink = clamp((Math.abs(time%3.8 - 3.65)-.025)*14,0,1)
  const open = (1-sleep)*(1-ramp(.15,.55,love))*(1-.94*stretch)*blend(blink,1,action==='pounce'?1:dizzy)*(1-.94*dazed)*(1-curl)
  for (const side of [-1,1]) {
    const twitch = .22*Math.max(0,sin(3*time+side))**18
    const ear = joint(head,[side*11.5,17-4*fallen-3*curl,0],-.1+.31*fallen-.52*curl,0,-side*(.07 + twitch + .4*sleep+.25*curl))
    shape(ear,[0,0,0],[9.8,19-4*curl,7.6],coat,0,0,0,.56,4.2)
    shape(ear,[0,2,3.5],[5.1,9.4-2*curl,2.9],0x38304d,0,0,.2,.64)
    const eye = joint(head,[side*8.8,-1.4,16.9],0,side*.37)
    const pupilX = lookX*.6
    if (open > .14) {
      const regular = 1-dizzy
      if (regular>.01) {
        shape(eye,[0,0,0],[5.5,5.75*open*regular,1.5],0xffc442,0,0,.94)
        shape(eye,[pupilX,0,.95],[4.05,4.45*open*regular,1.15],0x090913,0,0,.94)
        shape(eye,[pupilX-1.45,2.1*open,2.1],[.62,.68*open*regular,.38],0xfff0bd,0,0,.95)
      }
      if (dizzy>.01) {
        let previous: Point = [0,0,2.1]
        for (let i=1;i<=22;i++) {
          const a = i*.57+fall*36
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
  if (meow>.05) shape(head,[0,-9,18],[4,5*meow,1.7],0xf884ac,0,0,.4)
  if (action==='loading') for (let i=0; i<9; i++) {
    const a = i*PI*2/9+time*7
    const y = 11+3.4*cos(a)
    const z = 19*Math.sqrt(1-(y/19)**2)
    const r = .5 + i*.1
    shape(head,[4*sin(a),y,z],[r,r,r],0xeeecff,0,0,i/9)
  }
}
