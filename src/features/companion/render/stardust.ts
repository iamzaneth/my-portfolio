import type { Companion } from '../simulation/companion.ts'
import { ramp } from '../spatialMath.ts'

const star = new Path2D('M0 -1 Q.1 -.1 .85 0 Q.1 .1 0 1 Q-.1 .1 -.85 0 Q-.1 -.1 0 -1')
const palette = ['#b7dfff', '#f5f0ff', '#cfbaff']

// Particles live in screen coordinates. A turn leaves the old glints in place.
// Reuse the cat's small overlay, fading before its edge instead of drawing
// another full-page trail on top of the comet cursor.
export class Stardust {
  private particles = Array.from({length:16}, () => ({
    x:0, y:0, vx:0, vy:0, age:1, life:0, size:0,
  }))
  private next = 0
  private carry = 0
  private glow?: CanvasGradient

  reset() {
    this.carry = 0
    for (const p of this.particles) p.age = 1
  }

  draw(ctx: CanvasRenderingContext2D, cat: Companion, dt: number) {
    const { speed, vx, vy, swim, scale, displayX, displayY } = cat
    const energy = ramp(100,750,speed)
    const flare = energy*(.38+.62*swim.kick) + .6*swim.brake
    ctx.save()
    if (flare>.02) {
      if (!this.glow) {
        this.glow = ctx.createRadialGradient(0,0,0,0,0,1)
        this.glow.addColorStop(0,'#b6dfff85')
        this.glow.addColorStop(.46,'#9495ff53')
        this.glow.addColorStop(1,'#7068ee00')
      }
      ctx.save()
      ctx.rotate(Math.atan2(vy,vx))
      ctx.translate(-21+28*swim.brake,0)
      ctx.scale(63,44)
      ctx.globalAlpha = flare
      ctx.fillStyle = this.glow
      ctx.fillRect(-1,-1,2,2)
      ctx.restore()
    }
    if (speed>115) {
      const nx = vx/speed, ny = vy/speed
      this.carry += dt*(speed/18+12*swim.kick)
      while (this.carry>=1) {
        this.carry--
        const p = this.particles[this.next++ % this.particles.length]
        const side = (this.next%2 ? -1 : 1)*(9+Math.random()*12)
        const behind = 31*scale + this.carry*18
        p.x = displayX-nx*behind-ny*side
        p.y = displayY-ny*behind+nx*side
        p.vx = vx*.18-ny*side*2
        p.vy = vy*.18+nx*side*2
        p.size = (1.25+Math.random()*2.1)*(.68+.32*energy)
        p.age = 0
        p.life = .26+Math.random()*.19
      }
    }
    for (let i=0;i<this.particles.length;i++) {
      const p = this.particles[i]
      if (p.age>=p.life) continue
      p.age += dt
      p.x += p.vx*dt
      p.y += p.vy*dt
      const x = p.x-displayX, y = p.y-displayY
      const opacity = (1-ramp(63,116,Math.hypot(x,y)))*(1-ramp(.1,1,p.age/p.life))
      if (opacity<=0) {
        p.age = p.life
        continue
      }
      ctx.save()
      ctx.globalAlpha = opacity*.86
      ctx.translate(x/scale,y/scale)
      ctx.scale(p.size,p.size)
      ctx.fillStyle = palette[i%palette.length]
      ctx.fill(star)
      ctx.restore()
    }
    ctx.restore()
  }
}
