import type { Companion } from '../simulation/companion.ts'
import { clamp, ramp } from '../spatialMath.ts'

type Paint = string | CanvasGradient
const { sin, cos, PI } = Math
const rim = '#b6b5ff', dark = '#12122d', lavender = '#8583ec'
const sparkle = new Path2D('M0 -1 Q.1 -.1 1 0 Q.1 .1 0 1 Q-.1 .1 -1 0 Q-.1 -.1 0 -1')
const heart = new Path2D('M0 1 C-2 -.5 -.7 -1.4 0 -.6 C.7 -1.4 2 -.5 0 1')
const ear = new Path2D('M-30 -8 Q-33 -36 -28 -37 Q-23 -38 -8 -19Z')
const pink = new Path2D('M-27 -14 Q-29 -31 -26 -31 L-14 -19Z')

export function drawCat(c: CanvasRenderingContext2D, cat: Companion, lookX: number, lookY: number, effectsOnly = false) {
  const { time: t, swim, sleep, progress: p, action } = cat
  const play = sin(PI * p)
  const leap = cat.strike
  const happy = cat.affection
  c.lineCap = c.lineJoin = 'round'

  function paint(fill: Paint, outline?: string, thickness = 1.5, shape?: Path2D) {
    c.fillStyle = fill
    if (shape) c.fill(shape)
    else c.fill()
    if (!outline) return
    c.strokeStyle = outline
    c.lineWidth = thickness
    if (shape) c.stroke(shape)
    else c.stroke()
  }
  function oval(x: number, y: number, w: number, h: number, fill: Paint, stroke?: string) {
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, PI * 2)
    paint(fill, stroke)
  }
  function line(x: number, y: number, u: number, v: number, a: number, b: number, color: Paint, width = 1.5) {
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(u, v, a, b)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function glyph(x: number, y: number, size: number, color: string, shape = sparkle) {
    c.save()
    c.translate(x, y)
    c.scale(size, size)
    paint(color, undefined, 0, shape)
    c.restore()
  }
  if (!effectsOnly) drawFallback()
  function drawFallback() {
    const coat = c.createRadialGradient(-10, -18, 4, 0, 0, 40)
    coat.addColorStop(0, '#5754a7')
    coat.addColorStop(.6, '#29285d')
    coat.addColorStop(1, dark)
    c.save()
    const { tuck, reach, climb, breath } = cat.spine.pose(cat)
    const { chest, pelvis, root, waist } = cat.spine
    function project(frame: Float32Array, x: number, y: number, z: number): [number, number] {
      return [
        frame[12]+frame[0]*x+frame[4]*y+frame[8]*z,
        -frame[13]-frame[1]*x-frame[5]*y-frame[9]*z,
      ]
    }
    const tail = cat.tail.pose(cat)
    for (const outline of [true,false]) {
      for (let i=1;i<tail.length;i++) {
        const a = tail[i-1], b = tail[i]
        c.beginPath()
        c.moveTo(...project(pelvis,...a))
        c.lineTo(...project(pelvis,...b))
        c.strokeStyle = outline ? rim : dark
        c.lineWidth = (outline ? 11 : 8)-3*i/tail.length
        c.stroke()
      }
    }

    function leg(front: boolean, far: boolean) {
      const frame = front ? chest : pelvis
      const side = far ? 1 : -1
      const target = swim.paws[(far ? 2 : 0)+(front ? 1 : 0)]
      const swatting = front && (cat.paw===0 || (cat.paw===1)===far)
      const swat = swatting ? leap : 0
      const extend = front ? cat.stretch : action==='wake' ? cat.stretch : 0
      const z = target.z*(1-tuck) + swat*11 + (front ? 12 : -8)*extend - (front ? 17*climb*reach : 0)
      const height = target.y + swat*14 + 10*extend + (swatting ? 22*cat.pawLift : 0)
      const [x,y] = project(frame,side*(9+(front ? 10*climb : 0))+target.x,height,z)
      const [ax,ay] = project(frame,side*9,0,0)
      const [kx,ky] = project(frame,side*9,height*.65,front ? -4 : 6)
      const fur = far ? '#222149' : '#353372'
      line(ax,ay,kx,ky,x,y,lavender,15)
      line(ax,ay,kx,ky,x,y,fur,12)
    }
    leg(false, true)
    leg(true, true)
    const [wx,wy] = project(root,...waist)
    const [hx,hy] = project(pelvis,0,0,0)
    const [cx,cy] = project(chest,0,0,0)
    line(hx,hy,wx,wy,cx,cy,rim,36+6*tuck)
    line(hx,hy,wx,wy,cx,cy,coat,33+6*tuck)
    leg(false, false)
    leg(true, false)

    // The head leads each turn, with an independent eye line and ear twitch.
    const fx = chest[8]
    const [headX,headY] = project(chest,cat.glance*4,16-5*reach-7*tuck,10+3*reach+2*leap)
    c.translate(headX, headY)
    const lean = .48*Math.atan2(chest[4],Math.max(.25,chest[5]))
    c.rotate(lean - .28*cat.yawn - (action==='meow' ? .3*play : 0) + .05*breath + .23*happy*sin(p*4*PI) - .19*sleep - .12*leap)
    oval(0, 20, 18, 5.5, '#7677ec', '#a8dfff')
    const fur = c.createRadialGradient(-8, -14, 2, 0, 0, 33)
    fur.addColorStop(0, '#494588')
    fur.addColorStop(.7, '#201e48')
    fur.addColorStop(1, '#393670')
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(sign, 1)
      c.rotate(-.13 * sleep + .12 * Math.pow(Math.max(0, sin(3 * t + sign)), 18))
      paint('#434180', rim, 1.7, ear)
      paint('#e399d4', undefined, 0, pink)
      c.restore()
    }
    oval(0, 0, 34, 23.5, fur, rim)
    if (sleep < .65) glyph(0, 26, 5, '#ffdf8f')
    const focus = cat.focus*(1-sleep)*(1-tuck)
    const eyeX = lookX*(1-focus) + focus*Math.tanh((cat.gazeX-headX)/32)
    const eyeY = lookY*(1-focus) + focus*Math.tanh((cat.gazeY-headY)/32)
    c.translate(eyeX*5 + fx*5*(1-focus), eyeY*3)
    glyph(0, -14, 5.5, '#ffe299')
    const blink = action!=='pounce' && cat.dizzy<.4 && cat.blink<.4
    for (const sign of [-1, 1]) {
      const x = 13 * sign
      if (sleep > .38 || cat.yawn>.35 || happy > .22 || blink) {
        line(x - 6, 3, x, happy > .22 ? -4 : 10, x + 6, 3, '#aeebff', 2.4)
      } else if (cat.dizzy>.4) {
        c.beginPath()
        for (let i=0;i<=28;i++) {
          const a = i*.49 + p*16
          c.lineTo(x+.26*i*cos(a),2+.26*i*sin(a))
        }
        c.strokeStyle = '#ffcf65'
        c.lineWidth = 1.5
        c.stroke()
      } else {
        oval(x, 2, 7.6, 8.4, '#77edff', '#151733')
        oval(x + eyeX * 2, 1 + eyeY * 2, 4.6, 6.4, '#11142f')
        oval(x - 2, -2, 2.25, 2.25, '#fff')
        oval(x + 3, 5, 1, 1, '#fff')
      }
      oval(sign * 21, 10, 4, 1.8, '#e69bc4')
      line(0, 9, sign * 3, 14, sign * 5, 10, '#eedaff')
      for (const y of [4, 10]) line(sign * 26, y, sign * 32, y, sign * 39, y + (y - 7), rim, 1.1)
    }
    oval(0, 7, 2.6, 1.8, '#ffbdd5')
    const mouth = action==='meow' ? play : cat.yawn
    if (mouth>.05) oval(0,13,4,5*mouth,'#f884ac')
    c.restore()
  }

  if (action==='pounce' && cat.impact) {
    // Keep the glint where the paw hit, even as the cat recoils.
    const u = (p-.44)/.56
    c.save()
    c.translate((cat.impact.x-cat.displayX)/cat.scale,(cat.impact.y-cat.displayY)/cat.scale)
    c.globalAlpha = .8*(1-u)**2
    c.strokeStyle = '#ffe4a6'
    c.beginPath()
    c.arc(0,0,6+u*23,0,2*PI)
    c.stroke()
    for (let i=0;i<6;i++) {
      const a = i*PI/3+.32
      const r = (i%2 ? 17 : 12)*(1+1.4*u)
      glyph(r*cos(a),r*sin(a),3.6-2*u,i%2 ? '#faf6ff' : '#ffdb89')
    }
    c.restore()
  }
  if (action==='purr' || cat.adrift) {
    const love = action === 'purr'
    const count = love ? 3 : 5
    for (let i = 0; i < count; i++) {
      const a = 5*t + i*2*PI/count
      const x = love ? (i-1)*30 + 5*sin(a) : 32*cos(a)
      const y = love ? -67 - p*20 + 7*cos(a) : -60 + 8*sin(a)
      glyph(x,y,love ? play*(i===1 ? 9 : 7) : cat.adrift*(4.6+sin(a)),love ? '#ff9dcc' : '#ffcf65',love ? heart : sparkle)
    }
  }
  if (action==='meow') {
    c.save()
    c.translate(0,cat.displayY<110*cat.scale ? 77 : -86)
    const size = ramp(0,.19,p)*(1-ramp(.74,1,p))
    c.scale(size,size)
    oval(7,0,36,14,'#f1eeff','#504688')
    oval(-9,17,3,2.5,'#f1eeff')
    c.fillStyle='#191a38'
    c.textAlign='center'
    c.font='bold 14px monospace'
    c.fillText('MEOW!',7,5)
    c.restore()
  }
  if (sleep > .4) {
    c.fillStyle = '#cde4ff'
    c.font = 'bold 15px monospace'
    for (let i = 0; i < 2; i++) {
      const phase = (t * .55 + i / 2) % 1
      c.globalAlpha = clamp(sin(phase * PI) * sleep, 0, 1)
      c.fillText('z', 15 + phase * 10, -44 - 21 * phase)
    }
    c.globalAlpha = 1
  }
}
