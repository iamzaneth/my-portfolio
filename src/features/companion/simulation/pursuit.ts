import { Companion, type FlightGoal, type Point } from './companion.ts'
import { clamp, ease, ramp } from '../spatialMath.ts'

const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x,a.y-b.y)
const strokeDistance = 168

function viewportEdge({ x,y }: Point, width: number, height: number) {
  const inset = Math.min(x,width-x,y,height-y)
  if (inset===y) return { x, y:0, dx:0, dy:1 }
  if (inset===height-y) return { x, y:height, dx:0, dy:-1 }
  if (inset===x) return { x:0, y, dx:1, dy:0 }
  return { x:width, y, dx:-1, dy:0 }
}

// A fixed depth near the cat turns the nose through the camera as the spot
// crosses its centre. A distant target keeps the body parallel to the flight.
function orientation(dx: number, dy: number, scale: number) {
  const gap = Math.hypot(dx,dy)
  const close = 1-ramp(58,140,gap/scale)
  const depth = Math.max(42*scale,.38*gap)
  return {
    yaw: Math.atan2(dx,depth),
    pitch: Math.atan2(dy,Math.hypot(dx,depth))*(1-.65*close),
  }
}

// Free distance along a ray, leaving a margin for the extended body.
function clearance(cat: Companion, dx: number, dy: number, width: number, height: number) {
  const margin = 62*cat.baseScale
  const x = dx>0 ? width-cat.x : cat.x
  const y = dy>0 ? height-cat.y : cat.y
  return Math.min((x-margin)/Math.max(.001,Math.abs(dx)),(y-margin)/Math.max(.001,Math.abs(dy)))
}

export function exitTarget(cat: Companion, point: Point, width: number, height: number, clearance: number): FlightGoal {
  const edge = viewportEdge(point,width,height)
  const x = edge.x-edge.dx*clearance, y = edge.y-edge.dy*clearance
  return { x, y, ...orientation(x-cat.x,y-cat.y,cat.baseScale) }
}

export class PointerTracker {
  private previous?: Point
  private stillAt?: Point
  private driftX = 0
  private driftY = 0
  private bend?: { side: number, age: number, room: number, rate: number, cruise: number }
  private entry?: Point

  start(point: Point, scale: number, width: number, height: number, mouse = true, current?: Companion) {
    this.reset()
    this.previous = point
    const cat = current ?? new Companion()
    if (!current) {
      cat.baseScale = cat.scale = scale
      const edge = viewportEdge(point,width,height)
      if (mouse && distance(point,edge)<80*scale) {
        cat.x = edge.x-68*scale*edge.dx
        cat.y = edge.y-68*scale*edge.dy
        // On first arrival only, enter beside the spot even if the mouse
        // stops on the border. Later close passes never push the cat away.
        this.entry = {
          x:point.x+scale*(55*edge.dx+36*Math.abs(edge.dy)*(point.x<width/2 ? 1 : -1)),
          y:point.y+scale*(55*edge.dy+36*Math.abs(edge.dx)*(point.y<height/2 ? 1 : -1)),
        }
      } else {
        // A first touch or a pointer already inside the page summons Orbit nearby.
        cat.x = point.x+(point.x<width/2 ? 1 : -1)*100*scale
        cat.y = point.y+(point.y<height/2 ? 1 : -1)*36*scale
      }
    }
    if (!current) Object.assign(cat,orientation(point.x-cat.x,point.y-cat.y,scale))
    return cat
  }

  reset() {
    this.previous = this.stillAt = undefined
    this.entry = undefined
    this.bend = undefined
    this.driftX = this.driftY = 0
  }

  private corner(cat: Companion, dx: number, dy: number, dt: number, width: number, height: number) {
    const scale = cat.baseScale
    if (cat.action || this.entry || cat.speed<75*scale || Math.hypot(dx,dy)<92*scale) {
      this.bend = undefined
      return
    }
    const ux = cat.vx/cat.speed, uy = cat.vy/cat.speed
    const angle = Math.atan2(ux*dy-uy*dx,ux*dx+uy*dy)
    if (!this.bend) {
      if (cat.speed<190*scale || Math.abs(angle)<1.28) return
      // A direct reversal has no preferred side. Commit to the roomier
      // one so a pixel of pointer noise cannot flip the arc mid-turn.
      const right = clearance(cat,-uy,ux,width,height)
      const left = clearance(cat,uy,-ux,width,height)
      const side = Math.abs(angle)>2.85 ? (right>left ? 1 : -1) : Math.sign(angle)
      const space = Math.min(clearance(cat,ux,uy,width,height),side>0 ? right : left)
      // Set curvature from the incoming momentum. Preserve more speed and
      // turn more slowly on fast approaches, tightening only near an edge.
      const pace = ramp(220,1250,cat.speed)
      const room = clamp(space/(cat.speed*(.18+.04*pace)+24*scale),0,1)
      const rate = 14-(4.8+1.8*pace)*room
      const cruise = Math.max(110*scale,cat.speed*(.14+(.31+.06*pace)*room))
      this.bend = { side, room, age:0, rate, cruise }
    }
    const { side, room, rate, cruise } = this.bend
    const remaining = angle*side < -2.65 ? 2*Math.PI+angle*side : angle*side
    if (remaining<.32) {
      this.bend = undefined
      return
    }
    const age = this.bend.age+dt*.5
    this.bend.age += dt
    const angular = side*Math.min(rate*ramp(.045*room,.055+.07*room,age),remaining*8)
    // Aim a little ahead of the tangent, so shoulders lead the curve.
    const lead = Math.min(.95,.095*rate)*ramp(0,.135,age)
    const heading = Math.atan2(uy,ux)+side*Math.min(remaining,lead)
    const aim = orientation(Math.cos(heading)*cat.speed,Math.sin(heading)*cat.speed,scale)
    return { ...aim, arc:{ angular, cruise, drag:10+26*(1-room) } }
  }

  follow(cat: Companion, point: Point, dt: number, width: number, height: number): FlightGoal {
    const gap = distance(cat,point)
    const last = this.previous ?? point
    this.previous = point
    const moved = !this.stillAt || distance(point,this.stillAt)>.5
    if (moved) this.stillAt = point
    const scale = cat.baseScale
    const mx = Math.min(width/2,68*scale), my = Math.min(height/2,66*scale)
    if (this.entry && (distance(point,last)>0 || distance(cat,this.entry)<5*scale)) this.entry = undefined
    if (cat.anchor) {
      this.bend = undefined
      const drift = cat.affection*14 + cat.adrift*19
      return {
        x:clamp(cat.anchor.x+drift*Math.sin(cat.progress*6),mx,width-mx),
        y:clamp(cat.anchor.y-drift,my,height-my),
        yaw:.36*cat.facing, pitch:0,
      }
    }
    const dx = point.x-cat.x, dy = point.y-cat.y
    const nx = dx/Math.max(1,gap), ny = dy/Math.max(1,gap)
    const aim = orientation(dx,dy,scale)
    const engaged = this.entry || cat.action==='pounce'
    const drift = engaged ? 0 : 1-ramp(86,strokeDistance,gap/scale)
    // A nearby pass can carry the cat sideways. Ignore pointer jumps and
    // discard inward motion so moving towards the nose never pushes it back.
    const vx = (point.x-last.x)/dt, vy = (point.y-last.y)/dt
    const gentle = drift*(1-ramp(100,260,Math.hypot(vx,vy)/scale))
    this.driftX = ease(this.driftX,vx*gentle,7,dt)
    this.driftY = ease(this.driftY,vy*gentle,7,dt)
    const across = (nx*this.driftY-ny*this.driftX)*.18*drift*ramp(8,42,gap/scale)
    // Leave room for extended paws. A closer pointer never repels the cat.
    const radius = (cat.action==='pounce' ? 49 : 63+16*cat.swim.coast)*scale
    const travel = Math.max(0,gap-radius)
    const x = clamp(this.entry?.x ?? cat.x+travel*nx-across*ny,mx,width-mx)
    const y = clamp(this.entry?.y ?? cat.y+travel*ny+across*nx,my,height-my)
    const corner = this.corner(cat,dx,dy,dt,width,height)
    if (corner) return { x, y, ...corner, spot:point, moved }

    // Coast facing the line of travel. At rest, allow a small glance either
    // side of the camera without steering the entire spine at every pixel.
    const moving = ramp(12,105,cat.speed/scale)
    const course = orientation(cat.vx,cat.vy,scale)
    // Keep the last course as momentum fades. Ease back towards the camera
    // only as the paws relax, unless the pointer has already moved away.
    const hold = cat.swim.coast
    const restYaw = hold*cat.yaw + (1-hold)*.42*aim.yaw
    const restPitch = hold*cat.pitch + (1-hold)*.5*aim.pitch
    const yaw = (1-drift)*aim.yaw + drift*(moving*course.yaw+(1-moving)*restYaw)
    const pitch = (1-drift)*aim.pitch + drift*(moving*course.pitch+(1-moving)*restPitch)
    const distant = !this.entry && gap>strokeDistance*scale
    return { x, y, yaw, pitch, spot:point, moved, drift, distant }
  }
}
