import { clamp, ramp, type Companion } from './motion'
import { depthScale, groundOffset } from './footwork'

type Paint = string | CanvasGradient
const { sin, cos, PI } = Math
const rim = '#b6b5ff', dark = '#12122d', lavender = '#8583ec'
const sparkle = new Path2D('M0 -1 Q.1 -.1 1 0 Q.1 .1 0 1 Q-.1 .1 -1 0 Q-.1 -.1 0 -1')
const heart = new Path2D('M0 1 C-2 -.5 -.7 -1.4 0 -.6 C.7 -1.4 2 -.5 0 1')
const ear = new Path2D('M-30 -8 Q-33 -36 -28 -37 Q-23 -38 -8 -19Z')
const pink = new Path2D('M-27 -14 Q-29 -31 -26 -31 L-14 -19Z')

export function drawCat(c: CanvasRenderingContext2D, cat: Companion, lookX: number, lookY: number, effectsOnly = false) {
  const { time: t, stride, run, sit, sleep, progress: p, action } = cat
  const play = sin(PI * p)
  const leap = cat.strike
  const happy = action === 'purr' ? play : 0
  const tumble = action === 'roll' ? play : 0
  const side = (1 - sit) * (1 - sleep)
  const breath = sin(t * 2.5) * (1 - run)
  const bob = breath - Math.abs(sin(stride)) * 6 * run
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
  c.save()
  c.translate(-4*cat.fallen, -4)
  c.scale(38 - play*8 + 25*cat.fallen, 8 + 3*cat.fallen)
  const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  shadow.addColorStop(0, '#030415b0')
  shadow.addColorStop(.52, '#05061c72')
  shadow.addColorStop(1, '#080c2400')
  c.fillStyle = shadow
  c.fillRect(-1, -1, 2, 2)
  c.restore()
  if (!effectsOnly) drawFallback()
  function drawFallback() {
    const coat = c.createRadialGradient(-10, -67, 4, 0, -46, 50)
    coat.addColorStop(0, '#5754a7')
    coat.addColorStop(.6, '#29285d')
    coat.addColorStop(1, dark)
    c.save()
    c.scale(cat.facing, 1)
    c.translate(0, -32 - 16 * tumble)
    if (tumble) c.rotate(cat.somersault)
    if (cat.fallen) c.rotate(cat.fallen*PI)
    if (cat.spin) c.scale(cos(4*PI*cat.spin),1)
    c.translate(0, 32)

    // Project the same articulated tail when WebGL is unavailable.
    const tail = cat.tail.pose(cat,[0,29-16*sit,-11],sin(PI*cat.spin),0)
    for (const outline of [true,false]) {
      for (let i=1;i<tail.length;i++) {
        const a = tail[i-1], b = tail[i]
        c.beginPath()
        c.moveTo(a[2]-a[0]*.72,-a[1])
        c.lineTo(b[2]-b[0]*.72,-b[1])
        c.strokeStyle = outline ? rim : dark
        c.lineWidth = (outline ? 11 : 8)-3*i/tail.length
        c.stroke()
      }
    }

    const shoulder = 14 * side * (1-.55*cat.curl)
    const bodyY = -24 + bob*(1-cat.curl) + 9 * sleep + 6*cat.stretch
    function leg(front: boolean, far: boolean) {
      const phase = stride + (far ? PI : 0) + (front ? 0 : PI * .78)
      const hip = (front ? shoulder : -15) + (far ? 1 : -1) * (front ? 8 : 4) * sit
      const paw = front && (cat.paw===0 || (cat.paw===1)===far) ? leap : 0
      const x = (hip + cos(phase) * (7+7*run)*cat.gait - paw * hip + (front ? 20*cat.stretch : 0))*(1-.55*cat.curl)
      const y = -6 - Math.max(0, sin(phase)) * cat.gait * 12 + paw * 16 - 10*cat.curl
      const fur = far ? '#222149' : '#353372'
      line(hip, bodyY, hip + (front ? -4 : 6), y - 7, x, y, lavender, 15)
      line(hip, bodyY, hip + (front ? -4 : 6), y - 7, x, y, fur, 12)
    }
    leg(false, true)

    oval(-2, bodyY, 21 + side * 7 + sleep * 9, 22 - sleep * 9, coat, rim)
    if (sit > .05) {
      oval(12, -12, 11 * sit, 10 * sit, '#333064')
      oval(-13, -12, 11 * sit, 10 * sit, '#333064')
    }
    if (sit < .5) leg(false, false)
    leg(true, true)
    leg(true, false)

    // The head leads each turn, with an independent eye line and ear twitch.
    c.translate(shoulder + 2 * leap, -51 + bob + 7 * side + 26 * sleep + 19*cat.stretch + 12*cat.curl)
    c.rotate(.05 * breath + .23 * happy * sin(p * 4 * PI) - .19 * sleep - .12 * leap)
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
    c.translate(lookX * 4 + side * 5, lookY * 2)
    glyph(0, -14, 5.5, '#ffe299')
    const blink = t % 3.9 > 3.74
    for (const sign of [-1, 1]) {
      const x = 13 * sign
      if (sleep > .38 || happy > .22 || cat.curl > .6 || blink) {
        line(x - 6, 3, x, happy > .22 ? -4 : 10, x + 6, 3, '#aeebff', 2.4)
      } else {
        oval(x, 2, 7.6, 8.4, '#77edff', '#151733')
        oval(x + lookX * 2, 1 + lookY * 2, 4.6, 6.4, '#11142f')
        oval(x - 2, -2, 2.25, 2.25, '#fff')
        oval(x + 3, 5, 1, 1, '#fff')
      }
      oval(sign * 21, 10, 4, 1.8, '#e69bc4')
      line(0, 9, sign * 3, 14, sign * 5, 10, '#eedaff')
      for (const y of [4, 10]) line(sign * 26, y, sign * 32, y, sign * 39, y + (y - 7), rim, 1.1)
    }
    oval(0, 7, 2.6, 1.8, '#ffbdd5')
    if (action==='loading') for (let i=0;i<8;i++) {
      const a = i*PI/4+t*6
      oval(6*cos(a),-12+6*sin(a),.8+i*.14,.8+i*.14,'#fff')
    }
    c.restore()
  }

  if (action==='pounce' && p>.4) {
    const u = (p-.4)/.6
    const x = 43*sin(cat.yaw), y = 43*depthScale*cos(cat.yaw)-groundOffset
    c.save()
    c.globalAlpha = 1-u
    c.strokeStyle = '#ffde93'
    c.beginPath()
    c.ellipse(x,y,7+u*36,3+u*13,0,0,2*PI)
    c.stroke()
    c.globalAlpha = 1-ramp(.05,.36,u)
    for (let i=0;i<8;i++) {
      const a = i*PI/4
      line(x+9*cos(a),y+5*sin(a),x+12*cos(a),y+7*sin(a),x+15*cos(a),y+9*sin(a),'#ffecb4',2)
    }
    c.restore()
  }
  if (action==='purr' || cat.fallen) {
    const love = action === 'purr'
    const count = love ? 3 : 5
    for (let i = 0; i < count; i++) {
      const a = 5*t + i*2*PI/count
      const x = love ? (i-1)*30 + 5*sin(a) : -30 + 24*cos(a)
      const y = love ? -86 - p*20 + 7*cos(a) : -70 + 8*sin(a)
      glyph(x,y,love ? play*(i===1 ? 9 : 7) : cat.fallen*(4.6+sin(a)),love ? '#ff9dcc' : '#ffcf65',love ? heart : sparkle)
    }
  }
  if (action==='meow') {
    c.save()
    c.translate(0,-99)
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
