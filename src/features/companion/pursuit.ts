import { depthScale, groundOffset } from './footwork.ts'
import { chaseTarget, clamp, Companion, ramp, sprintSpeed } from './motion.ts'

type Point = { x: number, y: number }
type Edge = Point & { dx: number, dy: number }
type Entry = Edge & { headroom: number }
type Circle = Point & { radius: number }
type Sample = Point & { floor: Point, following: boolean }
const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x,a.y-b.y)
const shortest = (angle: number) => Math.atan2(Math.sin(angle),Math.cos(angle))
const earClearance = 78

// Point on the nearest edge and its inward normal in screen coordinates.
function viewportEdge({ x,y }: Point, width: number, height: number): Edge {
  const inset = Math.min(x,width-x,y,height-y)
  if (inset===y) return { x, y:0, dx:0, dy:1 }
  if (inset===height-y) return { x, y:height, dx:0, dy:-1 }
  if (inset===x) return { x:0, y, dx:1, dy:0 }
  return { x:width, y, dx:-1, dy:0 }
}

function entryPosition({ x,y }: Point, edge: Entry, scale: number) {
  return {
    x:x-edge.dx*42*scale,
    y:y+(groundOffset-18*edge.dy)*scale+edge.headroom,
  }
}

function entryTarget(cat: Companion, point: Point, edge: Entry, width: number, height: number) {
  // On a quick return, close the remaining gap before turning in place.
  const ahead = (point.x-cat.x)*edge.dx+(point.y-cat.y)*edge.dy
  if (ahead < -50*cat.scale) return { ...chaseTarget(cat,point.x,point.y,width,height), backing:false }
  const heading = Math.atan2(edge.dx,edge.dy)
  const { x:tx, y:ty } = entryPosition(point,edge,cat.scale)
  const forward = (tx-cat.x)*edge.dx+(ty-cat.y)*edge.dy
  if (forward<0 || Math.cos(heading-cat.yaw)<0) return { x:cat.x, y:cat.y, heading, backing:false }
  return { x:tx, y:ty, heading, backing:false }
}

export function exitTarget(cat: Companion, point: Point, width: number, height: number, clearance: number) {
  const edge = viewportEdge(point,width,height)
  // Aim through the last spot before extending the chase beyond the canvas.
  // A diagonal sprint shouldn't cut the corner and exit far from the mouse.
  const offset = edge.dx ? cat.y-edge.y : cat.x-edge.x
  const beyond = clearance*(1-ramp(0,32,Math.abs(offset)))
  const x = edge.x-edge.dx*beyond, y = edge.y-edge.dy*beyond
  return { x, y, heading:Math.atan2(x-cat.x,(y-cat.y)/depthScale), backing:false }
}

// A small loop over the forepaws calls for sidesteps. Pivot only if the
// mouse actually sweeps around the footprint at the start of the arc.
function aroundFeet(samples: Sample[]): Circle | undefined {
  const last = samples.at(-1)!
  for (let i=samples.length-5; i>=0; i--) {
    const start = samples[i], center = start.floor
    const radius = distance(start,center)
    if (radius<5 || radius>48) continue
    const span = distance(last,start)
    if (span<Math.max(4,radius*.48)) continue
    const tolerance = Math.max(2.5,radius*.25)
    if (Math.abs(distance(last,center)-radius)>tolerance) continue
    const mid = samples[(i+samples.length-1)>>1]
    const cross = (mid.x-start.x)*(last.y-start.y)-(mid.y-start.y)*(last.x-start.x)
    const turn = (start.x-center.x)*(last.y-center.y)-(start.y-center.y)*(last.x-center.x)
    if (Math.abs(turn)<radius*span*.7 || cross*Math.sign(turn)<span*.45) continue
    if (start.following) {
      // Reject a loop centered on the nose when the feet are already
      // travelling. Use three points to locate the center of the curve.
      if (span<radius*1.15 || distance(last.floor,center)>Math.max(5,radius*.54)) continue
      const a = distance(mid,start)**2, b = span*span
      const cx = start.x + (a*(last.y-start.y)-b*(mid.y-start.y))/(2*cross)
      const cy = start.y + (b*(mid.x-start.x)-a*(last.x-start.x))/(2*cross)
      if (Math.hypot(cx-center.x,cy-center.y)>Math.max(4,radius*.22)) continue
    }
    let matches = true
    for (let j=i+1;j<samples.length-1;j++) {
      if (Math.abs(distance(samples[j],center)-radius)>tolerance) {
        matches = false
        break
      }
    }
    if (matches) return {...center,radius}
  }
}

export class PointerTracker {
  private samples: Sample[] = []
  private entry?: Entry
  private pivot?: Circle
  private previous?: Point
  private stillAt?: Point
  private quiet = 0
  private vx = 0
  private vy = 0
  private reverse = 0
  private turnAway?: number
  private settleYaw?: number
  private bearing?: number
  private approach = 0
  private lastBurst = -Infinity
  private escapeUntil = 0
  private running = 0
  private rollReady = true
  private lastRoll = -Infinity

  start(point: Point, scale: number, width: number, height: number, mouse = true, current?: Companion) {
    this.reset()
    const edge = viewportEdge(point,width,height)
    if (mouse && distance(point,edge)<100*scale && (!current || distance(current,edge)<180)) {
      // The model's origin is at its feet. Leave room for the ears below the window.
      this.entry = { ...edge, headroom:edge.dy<0 && !current ? earClearance*scale : 0 }
    }
    // A quick return interrupts the exit where the cat actually is.
    if (current) return current
    const cat = new Companion()
    cat.scale = scale
    cat.sit = 0
    if (this.entry) {
      cat.yaw = Math.atan2(edge.dx,edge.dy)
      // Measure the first step from the actual sample, even across a scrollbar.
      const start = entryPosition(point,this.entry,scale)
      cat.x = start.x-edge.dx*groundOffset*scale
      cat.y = start.y-edge.dy*groundOffset*scale
      return cat
    }
    // Away from the edges start beside the spot with the paws within reach.
    const fromTop = point.y<100*scale
    cat.yaw = fromTop ? 0 : Math.atan2(point.x-width/2, width*.10)
    cat.x = point.x-42*scale*Math.sin(cat.yaw)
    cat.y = clamp(point.y+scale*(groundOffset-18*Math.cos(cat.yaw)),0,height-13)
    this.bearing = cat.yaw
    // Let the first few strides follow the initial line of sight before
    // steering with lateral motion. From the top, respond immediately.
    if (!fromTop) this.approach = clamp(2.24-1.8*point.y/height,.35,1.7)
    return cat
  }

  reset() {
    this.samples.length = 0
    this.entry = undefined
    this.pivot = this.previous = this.stillAt = undefined
    this.turnAway = this.bearing = this.settleYaw = undefined
    this.vx = this.vy = this.reverse = this.quiet = this.approach = 0
    this.lastBurst = this.lastRoll = -Infinity
    this.escapeUntil = this.running = 0
    this.rollReady = true
  }

  follow(cat: Companion, point: Point, dt: number, width: number, height: number, chasingMouse = true) {
    const { x,y } = point
    const floor = { x:cat.x, y:cat.y-groundOffset*cat.scale }
    const gap = distance(point,floor)
    const last = this.previous ?? point
    const dx = x-last.x, dy = y-last.y
    this.previous = point
    const mix = 1-Math.exp(-dt*(this.approach>0 ? 12 : 22))
    this.vx += (dx/dt-this.vx)*mix
    this.vy += (dy/dt-this.vy)*mix
    const speed = Math.hypot(this.vx,this.vy)
    this.approach = this.vy < -48 ? 0 : Math.max(0,this.approach-dt)
    const place = (px:number,py:number,heading:number,backing=false) => ({
      x:clamp(px,43,width-43), y:clamp(py,0,height-13), heading, backing,
    })
    const aim = (angle:number,backing=false) => place(
      x-Math.sin(angle)*42*cat.scale, y+cat.scale*(groundOffset-18*Math.cos(angle)), angle, backing)

    const moved = !this.stillAt || distance(this.stillAt,point)>(cat.sleep>.4 ? 5 : .75)
    if (moved) {
      this.stillAt = point
      this.quiet = 0
      this.settleYaw = undefined
    } else this.quiet += dt
    // A roll needs both a genuine flick away from the paws and a running
    // start. Keep the cue briefly while the cat turns to face the escape.
    const along = ((x-floor.x)*this.vx + (y-floor.y)*this.vy) / Math.max(1,gap)
    if (!chasingMouse || cat.action || gap < 85*cat.scale || along < -100) {
      this.lastBurst = -Infinity
      this.escapeUntil = this.running = 0
      if (!cat.action && gap < 85*cat.scale) this.rollReady = true
    } else {
      if (moved && along > sprintSpeed) {
        // Two samples exclude a single jump when a pointer reappears.
        if (cat.time-this.lastBurst < .09) this.escapeUntil = cat.time+.32
        this.lastBurst = cat.time
      }
      const heading = Math.atan2(x-floor.x,(y-floor.y)/depthScale)
      const aligned = Math.abs(shortest(heading-cat.yaw)) < .32
      this.running = aligned && cat.speed > sprintSpeed*.5 && !cat.backing ? this.running+dt : 0
      const lead = clamp(width*.22,265,340)*cat.scale
      if (this.rollReady && cat.time-this.lastRoll > 1.6 && cat.time < this.escapeUntil &&
          this.running >= .075 && gap > lead) {
        cat.play('roll')
        this.rollReady = false
        this.lastRoll = cat.time
      }
    }
    if (distance(point,last)>65 || this.quiet>.45 || gap>95 || speed>380) {
      this.samples.length = 0
      this.pivot = undefined
      this.turnAway = this.bearing = undefined
      this.approach = 0
      this.reverse = 0
    }
    // Until the mouse clears the edge, the usual viewport limits can put
    // the paws ahead of it. Hold the inward heading through those first steps.
    if (this.entry) {
      const edge = this.entry
      const inward = this.vx*edge.dx+this.vy*edge.dy
      // Ease the feet up to the spot at walking pace once the ears appear.
      // Never turn the extra height of the model into an initial sprint.
      if (edge.headroom>0) {
        const progress = ramp(18,125,(edge.y-y)/cat.scale)
        const remaining = earClearance*cat.scale*(1-progress)
        const catchUp = Math.max(110-speed,speed*.15)
        edge.headroom -= clamp(edge.headroom-remaining,0,catchUp*dt)
      }
      const entering = distance(point,edge)<125*cat.scale || (edge.headroom>0 && inward>0 && speed<285)
      if ((!cat.action || cat.action==='wake') && inward>=-48 && entering) {
        const goal = entryTarget(cat,point,edge,width,height)
        this.bearing = goal.heading
        return goal
      }
      this.entry = undefined
    }
    if (cat.action==='roll') {
      const goal = chaseTarget(cat,x,y,width,height)
      return place(goal.x,goal.y,goal.heading)
    }
    if (cat.action==='purr' || cat.action==='fall' || cat.action==='loading') {
      // Reacquire the spot after the animation, even if the pointer has
      // stopped. Do not carry the shake or a previous turn into the chase.
      this.quiet = this.reverse = 0
      this.samples.length = 0
      this.turnAway = this.bearing = this.pivot = undefined
      if (cat.action==='fall' && cat.staggerAt) return place(cat.staggerAt.x,cat.staggerAt.y,cat.yaw)
      return place(cat.x,cat.y,cat.yaw)
    }
    // At the top of the screen, an upward chase can end with the nose
    // outside the viewport. Turn back as the spot re-enters below the paws.
    if (y<112*cat.scale && cat.y<100*cat.scale && this.vy>24 && Math.cos(cat.yaw)<-.55 && !cat.action) {
      this.turnAway = Math.atan2(this.vx,this.vy/depthScale)
      this.pivot = this.bearing = undefined
      this.reverse = 0
    }
    if (this.quiet>.5 && gap<85 && !cat.action) {
      if (this.settleYaw===undefined) {
        const facing = shortest(cat.yaw)
        this.settleYaw = x>width-86 ? .65 : facing>-.99 && facing<-.4 ? facing : -.62
      }
      return aim(cat.yaw+clamp(shortest(this.settleYaw-cat.yaw),-.35,.35))
    }

    if (this.pivot && Math.abs(distance(point,this.pivot)-this.pivot.radius)>Math.max(6,this.pivot.radius*.36)) {
      this.pivot = undefined
      this.samples.length = 0
    }
    if (!this.pivot && gap<60 && this.turnAway===undefined) {
      const recent = this.samples.at(-1)
      if (!recent || distance(recent,point)>=1.5) {
        this.samples.push({x,y,floor,following:this.bearing!==undefined})
        if (this.samples.length>38) this.samples.shift()
        this.pivot = aroundFeet(this.samples)
      }
    }
    if (this.pivot) {
      this.reverse = 0
      this.bearing = undefined
      const center = this.pivot
      return place(center.x,center.y+cat.scale*groundOffset,Math.atan2(x-center.x,y-center.y))
    }

    // For a close pursuit, guide the nose with the pointer. Only the part
    // of the displacement across the spine steers the body. Its longitudinal
    // component can be negative, which produces a natural backward walk.
    if (this.turnAway!==undefined) {
      const error = shortest(this.turnAway-cat.yaw)
      if (Math.abs(error)<.16 || gap>70) {
        this.bearing = this.turnAway
        this.turnAway = undefined
      } else if (cat.y<110*cat.scale) {
        return place(x,y-8*cat.scale,this.turnAway)
      } else return aim(cat.yaw+clamp(error,-.7,.7))
    }
    const close = gap<76 && speed<(this.approach>0 ? 360 : 285)
    if (close && this.bearing===undefined && gap>=34*cat.scale && cat.speed<190) this.bearing = cat.yaw
    if (close && this.bearing!==undefined) {
      const side = dx*Math.cos(this.bearing)-dy*Math.sin(this.bearing)/depthScale
      const steering = 1-ramp(0,.28,this.approach)*ramp(30,80,speed)
      this.bearing += steering*clamp(side/(99*cat.scale),-5*dt,5*dt)
      const fx = Math.sin(this.bearing), fy = Math.cos(this.bearing)*depthScale
      const along = (this.vx*fx+this.vy*fy)/Math.hypot(fx,fy)
      if (along < -8 && along < -.9*speed && steering>.5) this.reverse += -along*dt
      else if (along>4 || speed>25) this.reverse = 0
      const room = 76-32*clamp((speed-42)/10,0,1)
      if (this.reverse>room || (this.reverse>2 && speed>190)) {
        this.turnAway = Math.atan2(this.vx,this.vy/depthScale)
        this.reverse = 0
        this.bearing = undefined
        return aim(cat.yaw+clamp(shortest(this.turnAway-cat.yaw),-.7,.7))
      }
      return aim(this.bearing,this.reverse>2 || (steering<.5 && along < -.75*speed))
    }
    const goal = chaseTarget(cat,x,y,width,height)
    return place(goal.x,goal.y,goal.heading)
  }
}
