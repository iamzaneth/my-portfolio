import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chaseTarget, Companion, duration, sprintSpeed } from '../src/features/companion/motion.ts'
import { PointerTracker } from '../src/features/companion/pursuit.ts'
import { poseOrbit } from '../src/features/companion/rig.ts'
import { depthScale, groundOffset } from '../src/features/companion/footwork.ts'
import { createSkin } from '../src/features/companion/skin.ts'

test('the spot can be on any side of the cat and the cat follows into the header', () => {
  const cat = Object.assign(new Companion(),{ x:450, y:400 })
  const aim = (x,y) => chaseTarget(cat,x,y,900,700)
  assert.ok(aim(450,330).y > 330)
  assert.ok(aim(450,470).y < 470)
  assert.ok(aim(600,393).x < 600)
  assert.ok(aim(300,393).x > 300)
  assert.ok(aim(450,40).y < 70)
})

test('entering from above follows the first mouse sample through the navigation bar', () => {
  for (const fps of [30,60,120]) {
    const tracker = new PointerTracker()
    const cat = tracker.start({x:840,y:2},1.1,1366,768)
    assert.equal(cat.sit,0)
    assert.equal(cat.x,840)
    assert.equal(cat.y,0)
    for (let i=0;i<2*fps;i++) {
      const pointer = {x:840,y:2+i*150/fps}
      const g = tracker.follow(cat,pointer,1/fps,1366,768)
      const before = cat.y
      cat.step(1/fps,g.x,g.y,1.1,g.heading,g.backing)
      assert.ok(cat.y>=before && cat.y<=pointer.y)
      assert.ok(pointer.y-cat.y<30)
      assert.ok(Math.abs(cat.x-pointer.x)<1)
    }
    // Re-entering does not reuse the previous position or gesture history.
    const next = tracker.start({x:190,y:4},1.1,1366,768)
    assert.equal(next.x,190)
    assert.equal(next.y,0)
  }
})

test('an upward chase turns back toward the pointer within the header', () => {
  for (const fps of [30,60,120]) {
    const tracker = new PointerTracker()
    const cat = tracker.start({x:430,y:370},1.1,1366,768)
    for(let i=0;i<=fps*3.5;i++) {
      const t=i/fps
      const y=t<1.5 ? 370 : t<3 ? 370-240*(t-1.5) : 10+120*(t-3)
      const g = tracker.follow(cat,{x:430,y},1/fps,1366,768)
      cat.step(1/fps,g.x,g.y,1.1,g.heading,g.backing)
      if (t===3) assert.ok(cat.y<55 && Math.cos(cat.yaw)<-.85)
    }
    assert.ok(Math.cos(cat.yaw)>.85 && cat.y<70 && cat.y>30)
  }
})

test('stopping leads to rest without a spurious click', () => {
  const cat = new Companion()
  let strikes = 0
  for (let i=0; i<240; i++) {
    const action = cat.action
    cat.step(1/60, 400, 300, .86)
    if (!action && cat.action === 'pounce') strikes++
  }
  assert.equal(strikes,0)
  assert.ok(cat.sit > .99)
})

test('a swat clears the face, lands on the spot, then returns to stance', () => {
  for (const yaw of [-1.3,0,1.3]) for (const paw of [-1,0,1]) {
    const cat = Object.assign(new Companion(),{yaw,paw,sit:0})
    cat.play('pounce')
    function toes(progress) {
      cat.progress = progress
      const result = []
      poseOrbit(cat,0,.8,(m,_color,_glow,_taper,softness)=>{
        if (softness===1) result.push([m[12],m[13]])
      })
      assert.equal(result.length,4)
      return result
    }
    const resting = toes(0)
    const raised = toes(.24)
    const landed = toes(.46)
    for (const [index,side] of [[1,-1],[3,1]]) {
      if (paw!==0 && paw!==side) continue
      assert.ok(side*raised[index][0]>27)
      assert.ok(raised[index][1]>resting[index][1]+25)
      assert.ok(Math.abs(landed[index][0]-44*Math.sin(yaw))<7)
    }
    assert.deepEqual(toes(1),resting)
  }
})

test('the coat is one connected surface in resting, moving and striking poses', () => {
  const skin = createSkin()
  for (const pose of [{}, {sleep:1}, {sit:0,gait:1,crouch:1,yaw:1.6},
    {sit:0,action:'fall',progress:.62,yaw:-1.24}, {sit:0,action:'fall',progress:.749,yaw:-1.24},
    {sit:0,run:1,gait:1,stride:2.4}, {sit:0,action:'pounce',progress:.5}]) {
    skin.reset()
    poseOrbit(Object.assign(new Companion(),pose), 0, 1, (matrix, color, glow, taper, softness, capsule) => {
      if (softness) skin.add(matrix,taper,softness,capsule)
    })
    const { faces, vertices, vertexCount, indexCount } = skin.build()
    assert.ok(vertexCount > 0 && vertexCount*6 <= vertices.length && indexCount <= faces.length)
    assert.ok(vertices.subarray(0,vertexCount*6).every(Number.isFinite))
    const parent = Array.from({length:vertexCount}, (_,i) => i)
    function root(i) {
      while (parent[i] !== i) {
        parent[i] = parent[parent[i]]
        i = parent[i]
      }
      return i
    }
    for (let i=0; i<indexCount; i+=3) {
      parent[root(faces[i+1])] = root(faces[i])
      parent[root(faces[i+2])] = root(faces[i])
    }
    assert.equal(new Set(parent.map(root)).size,1,JSON.stringify(pose))
  }
})

test('slow movement lowers the shoulders, then opens up into a run', () => {
  const cat = new Companion()
  for (let i = 0; i < 60; i++) cat.step(1/60, i, 0, .86)
  assert.ok(cat.crouch > .95 && cat.run < .05)
  assert.ok(Math.abs(cat.yaw - Math.PI/2) < .05)
  for (let i = 0; i < 30; i++) cat.step(1/60, 60 + 8*i, 0, .86)
  assert.ok(cat.crouch < .1 && cat.run > .95)
})

test('a turn across the back takes the short arc', () => {
  const cat = new Companion()
  cat.yaw = Math.PI - .1
  cat.step(1/60, -2, -100, 1)
  assert.ok(cat.yaw > Math.PI - .1 && cat.yaw < Math.PI)
})

for (const mode of ['crawl','run','pivot','backwards']) {
  test(mode + ' keeps loaded feet fixed on the ground and steps with all four paws', () => {
    const cat = Object.assign(new Companion(),{x:200, y:300, scale:.86, sit:0})
    const lifts = [0,0,0,0], contacts = [0,0,0,0], previous = []
    for (let i=0;i<480;i++) {
      const t = i/120
      if (mode === 'pivot') {
        const x = 200 + 20*Math.sin(t*2), y = 300 - groundOffset*cat.scale + 20*depthScale*Math.cos(t*2)
        cat.stroke(x, i*1000/120, y)
        const goal = chaseTarget(cat,x,y,900,700)
        cat.step(1/120,goal.x,goal.y,.86,goal.heading)
      } else if (mode==='backwards') {
        if (!i) cat.yaw = Math.PI/2
        cat.step(1/120,200 - t*40,300,.86,Math.PI/2,true)
      } else cat.step(1/120,200 + t*(mode==='crawl'?48:320),300,.86)
      const c=Math.cos(cat.yaw),s=Math.sin(cat.yaw)
      cat.feet.paws.forEach((paw,j) => {
        const x=cat.x+cat.scale*(c*paw.x+s*paw.z)
        const y=cat.y+cat.scale*(depthScale*(c*paw.z-s*paw.x)-groundOffset)
        if (paw.lift > 3) lifts[j]++
        if (paw.planted && previous[j]) {
          assert.ok(Math.hypot(x-previous[j].x,y-previous[j].y)<1e-6)
          contacts[j]++
        }
        previous[j] = paw.planted ? {x,y} : null
      })
    }
    assert.ok(lifts.every(n=>n>30) && contacts.every(n=>n>30))
    if (mode==='pivot') {
      assert.ok(cat.yaw > 2*Math.PI)
      assert.ok(Math.hypot(cat.x-200,cat.y-300) < .01)
      assert.equal(cat.action,null)
    }
  })
}

test('walking backwards reverses the four beats while keeping a supporting pair', () => {
  for (const backing of [false,true]) {
    const cat = Object.assign(new Companion(), {x:400, y:350, yaw:Math.PI/2, sit:0})
    const order = []
    for (let i=0;i<480;i++) {
      const planted = cat.feet.paws.map(p=>p.planted)
      cat.step(1/120,400+(backing?-1:1)*38*i/120,350,1,Math.PI/2,backing)
      if (i<120) continue
      assert.ok(cat.feet.paws.filter(p=>p.planted).length>=2)
      cat.feet.paws.forEach((p,j)=>{ if (planted[j] && !p.planted) order.push(j) })
    }
    assert.ok(order.length>=15)
    for (let i=1;i<order.length;i++) assert.equal((order[i]-order[i-1]+4)%4,backing?3:1)
  }
})

test('a shake ends in a visible face-up pose then recovers without a yaw jump', () => {
  for (const yaw of [-2.8,-1,0,1.8,3]) {
    const cat = Object.assign(new Companion(),{x:200,y:300,sit:0,yaw})
    cat.play('fall')
    for (let i=0;i<440;i++) {
      const previous = cat.yaw
      cat.step(1/120,200,300,1,cat.yaw)
      assert.ok(Math.abs(cat.yaw-previous)<.23)
      if (i===315) {
        assert.equal(cat.fallen,1)
        assert.equal(cat.dizzy,1)
        assert.ok(Math.cos(cat.yaw+1.24)>.999)
        const legs = []
        poseOrbit(cat,0,0,(m,color,glow,taper,softness,capsule)=>{
          if (capsule) legs.push(m[5])
        })
        assert.equal(legs.length,8)
        assert.ok(legs.every(y=>y>0),'all four legs point upwards')
      }
    }
    assert.equal(cat.action,null)
    assert.equal(cat.fallen,0)
    assert.equal(cat.dizzy,0)
  }
})

test('all animated body parts fit the GPU instance buffer and have finite transforms', () => {
  const cat = new Companion()
  for (const action of Object.keys(duration)) {
    cat.play(action)
    for (let i = 0; i < 60*duration[action]+2; i++) {
      cat.step(1/60, Math.sin(i/10)*140, i, .86)
      let instances = 0
      poseOrbit(cat, 1, -1, (transform, color, glow, taper, softness) => {
        assert.ok(transform.every(Number.isFinite))
        if (!softness) instances++
      })
      assert.ok(instances > 10 && instances <= 96)
    }
  }
})

test('Orbit brakes at the pointer and sleeps until the next movement', () => {
  for (const fps of [30, 60, 120]) {
    const cat = new Companion()
    for (let i = 0; i < 6 * fps; i++) {
      cat.step(1 / fps, 700, 200, .74)
      assert.ok(cat.x <= 700 && cat.y <= 200)
      if (i === fps) assert.ok(700 - cat.x < 1)
    }
    assert.ok(cat.sit > .99 && cat.sleep > .99)
    for (let i = 0; i < fps / 4; i++) cat.step(1 / fps, 100, 400, .74)
    // Wake and turn towards the new target before reaching full speed.
    assert.ok(cat.turning < 0 && cat.sleep < .05)
    for (let i = 0; i < fps / 8; i++) cat.step(1 / fps, 100, 400, .74)
    assert.ok(cat.run > .9)
  }
})

test('stroking, shaking and small movements are distinct', () => {
  for (const [delay, distance, reaction] of [[250, 60, 'purr'], [90, 75, 'fall'], [60, 4, null], [600, 50, null]]) {
    for (const angle of [0,Math.PI/4,Math.PI/2]) {
      const cat = new Companion()
      for (let i = 0; i <= 4; i++) {
        const d = i % 2 * distance
        cat.stroke(200 + d*Math.cos(angle), 800 + i * delay, 300 + d*Math.sin(angle))
      }
      assert.equal(cat.action, reaction)
    }
  }
})

test('a tap wakes the cat and it rests again at the last pointer position', () => {
  const cat = new Companion()
  cat.sleep = 1
  cat.play('pounce')
  for (let i = 0; i < 120; i++) cat.step(1 / 60, 0, 0, 1)
  assert.equal(cat.action, null)
  assert.ok(cat.sleep < .001)
  assert.ok(cat.sit > .99)
})

function playground(fps) {
  const cat = Object.assign(new Companion(), { x:400, y:350, yaw:Math.PI/2, scale:1.08, sit:0 })
  const tracker = new PointerTracker()
  function move(x,y) {
    cat.stroke(x, 800+cat.time*1000,y)
    const g = tracker.follow(cat,{x,y},1/fps,1200,800)
    cat.step(1/fps,g.x,g.y,1.08,g.heading,g.backing)
  }
  return {cat, move}
}

function chase(fps, start, end, seconds, chasingMouse = true) {
  const tracker = new PointerTracker()
  const cat = tracker.start(start,1.1,1366,768)
  const frames = []
  for (let i=-fps;i<=fps*2;i++) {
    const t = Math.min(1,Math.max(0,i/(seconds*fps)))
    const point = { x:start.x+(end.x-start.x)*t, y:start.y+(end.y-start.y)*t }
    const g = tracker.follow(cat,point,1/fps,1366,768,chasingMouse)
    cat.step(1/fps,g.x,g.y,1.1,g.heading,g.backing)
    frames.push({ x:cat.x, y:cat.y, speed:cat.speed, action:cat.action, angle:cat.somersault, curl:cat.curl })
  }
  return frames
}

test('a long flick needs a running start, one forward roll, then a controlled landing', () => {
  for (const fps of [30,60,120]) {
    for (const [x,y,u,v] of [[160,400,1200,400],[1200,400,160,400],[400,100,400,690],[400,690,400,100],[300,150,1000,600]]) {
      const frames = chase(fps,{x,y},{x:u,y:v},.18)
      const start = frames.findIndex(f=>f.action==='roll')
      assert.ok(start>fps)
      assert.ok(frames[start-1].speed > sprintSpeed*.5)
      const rolling = frames.filter(f=>f.action==='roll')
      assert.ok(Math.abs(rolling.length - duration.roll*fps) <= 1.01)
      assert.ok(rolling.some(f=>f.curl>.99 && f.speed>sprintSpeed))
      assert.ok(rolling.at(-1).angle > 6.2)
      for (let i=1;i<rolling.length;i++) {
        const a=rolling[i-1], b=rolling[i]
        assert.ok(b.angle>=a.angle)
        assert.ok((b.x-a.x)*(u-x)+(b.y-a.y)*(v-y)>=0)
      }
      const landed = frames.at(-1)
      assert.equal(landed.action,null)
      assert.equal(landed.curl,0)
      assert.ok(Math.hypot(landed.x-u,landed.y-v)<60)
    }
  }
})

test('stationary, slow, short, single-sample and non-mouse motion cannot trigger a roll', () => {
  const start = {x:160,y:400}, far = {x:1200,y:400}
  for (const fps of [30,60,120]) {
    for (const frames of [chase(fps,start,start,1), chase(fps,start,far,1.3),
      chase(fps,start,{x:410,y:400},.06), chase(fps,start,far,1/fps), chase(fps,start,far,.28,false)]) {
      assert.ok(frames.every(f=>f.action!=='roll'))
    }
  }
})

test('a small reversal takes backward steps before committing to a U-turn', () => {
  for (const fps of [30,60,120]) {
    const {cat,move} = playground(fps)
    for (let i=0;i<fps;i++) move(434+60*i/fps,343)
    const start = cat.x
    let lifted = false
    for (let i=0;i<fps*.48;i++) {
      move(494-50*i/fps,343)
      if (cat.backing && cat.feet.paws.some(p=>p.lift>3)) lifted = true
    }
    assert.ok(lifted && cat.backing && cat.x<start-10 && Math.sin(cat.yaw)>.95)
    for (let i=0;i<fps*1.3;i++) move(470-50*i/fps,343)
    assert.ok(!cat.backing && Math.sin(cat.yaw)<-.9)
  }
})

test('small clockwise and counterclockwise circles pivot in place and release on exit', () => {
  for (const radius of [10,22,39]) for (const direction of [-1,1]) {
    const {cat,move} = playground(60)
    let initial
    for (let i=0;i<=360;i++) {
      const a = direction*i*Math.PI/120
      move(Math.round(400+radius*Math.cos(a)),Math.round(342+radius*Math.sin(a)))
      assert.equal(cat.action,null)
      if (i===120) initial={ x:cat.x, y:cat.y, yaw:cat.yaw }
      if (initial) assert.ok(Math.hypot(cat.x-initial.x,cat.y-initial.y)<1)
    }
    assert.ok(Math.abs(cat.yaw-initial.yaw+direction*2*Math.PI)<.05)
    for(let i=0;i<100;i++) move(950,530)
    assert.ok(cat.x>900)
  }
})

test('uneven, slow hand-drawn circles stay centered without a false reversal', () => {
  for (const radius of [7,16,24,32]) for (const seconds of [2,4,7]) {
    const {cat,move} = playground(60)
    const frames = seconds*60
    for (let i=0;i<=frames;i++) {
      const a = i*Math.PI*2/frames
      const dx = Math.cos(a)+.08*Math.cos(5*a)
      const dy = .9*Math.sin(a)+.07*Math.sin(6*a)
      move(Math.round(400+radius*dx),Math.round(343+radius*dy))
      assert.equal(cat.action,null)
      assert.equal(cat.backing,false)
      if (i>frames/4) assert.ok(Math.hypot(cat.x-400,cat.y-350)<1)
    }
    assert.ok(Math.abs(cat.yaw+1.5*Math.PI)<.4)
  }
})

test('the resting turn finishes and the cat falls asleep facing the viewer', () => {
  const {cat,move} = playground(60)
  for(let i=0;i<360;i++) move(370,190)
  assert.ok(cat.sleep>.99 && Math.cos(cat.yaw)>.5)
})

test('a loop at the nose after a straight approach uses sidesteps rather than a full pivot', () => {
  for (const fps of [30,60,120]) for (const sign of [-1,1]) {
    const {cat,move} = playground(fps)
    cat.yaw = 0
    for (let i=0;i<fps;i++) move(400,410+42*i/fps)
    const start = cat.yaw
    let sweep = 0
    for (let i=0;i<=3*fps;i++) {
      const a = sign*i*2*Math.PI/(3*fps)
      move(400+22*Math.sin(a),430+22*Math.cos(a))
      sweep = Math.max(sweep,Math.abs(cat.yaw-start))
      assert.equal(cat.action,null)
    }
    assert.ok(sweep>.2 && sweep<1)
  }
})

test('the tail bends continuously, retains its length and relaxes on the ground', () => {
  const cat = Object.assign(new Companion(), {x:200,y:300,sit:0,yaw:Math.PI/2})
  const hip = [0,35,-16]
  let previous, low=Infinity, high=-Infinity
  for (let i=0;i<1200;i++) {
    const dx = i<180 ? 4 : i<360 ? -3 : i<540 ? 20 : 0
    cat.step(1/120,cat.x+dx,cat.y,1,cat.yaw,i>=180 && i<360)
    hip[1] = 35-22*cat.sit
    const points = cat.tail.pose(cat,hip,0,0)
    const tip = points.at(-1)
    let length = 0
    for (let j=1;j<points.length;j++) {
      length += Math.hypot(...points[j].map((v,k)=>v-points[j-1][k]))
    }
    assert.ok(Math.abs(length-52)<1e-6)
    if (previous) assert.ok(Math.hypot(...tip.map((v,k)=>v-previous[k]))<7)
    previous = [...tip]
    if (i<360) {
      low=Math.min(low,tip[0])
      high=Math.max(high,tip[0])
    }
    if (i===170) assert.ok(tip[1]>68)
    if (i===500) assert.ok(tip[1]<55 && tip[2]<-60)
    if (i>1000) assert.ok(tip[1]>0 && tip[1]<7 && tip[2]>-5)
  }
  assert.ok(high-low>20)
})

test('the tail tip follows a turn with a delay and swings the other way on reversal', () => {
  const cat = new Companion()
  cat.sit = 0
  const offset = () => cat.tail.pose(cat,[0,35,-16],0,0).at(-1)[0]
  const initial = offset()
  cat.tail.advance(cat,1/120,4)
  assert.ok(Math.abs(offset()-initial)<1)
  for (let i=0;i<60;i++) cat.tail.advance(cat,1/120,4)
  const turning = offset()
  assert.ok(turning>15)
  cat.tail.advance(cat,1/120,-4)
  assert.ok(Math.abs(offset()-turning)<1)
  for (let i=0;i<60;i++) cat.tail.advance(cat,1/120,-4)
  assert.ok(offset()<-15)
})

test('the tail unwraps smoothly when a roll ends or a resting cat starts walking', () => {
  for (const action of [null,'roll']) for (const time of [0,2.935,7,12,22.099]) {
    const cat = Object.assign(new Companion(),{x:200,y:300,time,sit:0,idle:.99,yaw:Math.PI/2})
    if (action) cat.play(action)
    let previous
    for (let frame=0;frame<210;frame++) {
      cat.step(1/120,cat.x+(frame>100 ? 8 : 0),cat.y,1,cat.yaw)
      const tip = cat.tail.pose(cat,[0,35-22*cat.sit,-16],0,0).at(-1)
      if (previous) {
        const change = Math.hypot(...tip.map((v,k)=>v-previous[k]))
        assert.ok(change < (action ? 11 : 7))
      }
      previous = [...tip]
    }
    assert.ok(previous[1]>62)
  }
})
