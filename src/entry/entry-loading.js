(() => {
  const html = document.documentElement
  const overlay = document.getElementById('entry-loading')
  if (!overlay || !html.hasAttribute('data-entry-loading')) return

  const app = document.getElementById('root')
  const screen = overlay.querySelector('.entry-screen')
  const consolePanel = overlay.querySelector('.entry-console')
  const title = overlay.querySelector('.entry-title')
  const destination = overlay.querySelector('[data-entry-destination]')
  const bar = overlay.querySelector('.entry-progress')
  const logo = overlay.querySelector('.entry-logo')
  const artwork = createArtwork()
  const hold = 450
  const departureDuration = 550
  let frame = 0
  let started
  let departed
  let waiting = 0
  let flying = 0
  let steps = 3
  let ready = false

  function clamp(value) { return Math.min(1, Math.max(0, value)) }

  function ease(value) {
    const t = clamp(value)
    return t * t * (3 - 2 * t)
  }

  function setSteps(count) {
    if (steps === count) return
    bar.style.setProperty('--entry-progress', count / 16)
    steps = count
  }

  function schedule() {
    if (!frame && overlay.isConnected) frame = requestAnimationFrame(tick)
  }

  function tick(now) {
    frame = 0
    if (!overlay.isConnected) { cleanup(); return }
    if (!artwork) {
      if (ready) finish()
      return
    }

    started ??= now
    waiting = Math.min(now - started, hold)
    if (waiting === hold && ready && departed === undefined) {
      departed = now
      title.textContent = 'Gateway open'
      setSteps(16)
    }
    if (departed === undefined) setSteps(3 + Math.floor(waiting / hold * 11))
    else flying = clamp((now - departed) / departureDuration)
    artwork.draw(waiting, flying)
    if (flying === 1) finish()
    else if (waiting < hold || ready) schedule()
  }

  function appReady() {
    const label = app.dataset.entryTarget
    if (!label) return
    destination.textContent = `Destination / ${label}`
    ready = true
    schedule()
  }

  function resize() {
    if (!artwork) return
    artwork.resize()
    artwork.draw(waiting, flying)
  }

  function redrawLogo() {
    artwork?.draw(waiting, flying)
  }

  function cleanup() {
    cancelAnimationFrame(frame)
    observer?.disconnect()
    removal.disconnect()
    logo.removeEventListener('load', redrawLogo)
    document.removeEventListener('portfolio:entry-ready', appReady)
  }

  function finish() {
    cleanup()
    document.dispatchEvent(new Event('portfolio:entry-complete'))
  }

  const observer = artwork && typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : undefined
  const removal = new MutationObserver(() => {
    if (!overlay.isConnected) cleanup()
  })
  removal.observe(overlay.parentNode, { childList: true })
  observer?.observe(overlay)
  logo.addEventListener('load', redrawLogo)
  document.addEventListener('portfolio:entry-ready', appReady)
  resize()
  appReady()
  schedule()

  function createArtwork() {
    const visual = overlay.querySelector('.entry-visual')
    const art = overlay.querySelector('.entry-art')
    const stars = overlay.querySelector('.entry-stars')
    const flight = overlay.querySelector('.entry-flight')
    const scene = art.getContext('2d')
    const sky = stars.getContext('2d')
    const space = flight.getContext('2d')
    if (!scene || !sky || !space || typeof Path2D !== 'function' ||
        !CSS.supports('clip-path', 'polygon(evenodd, 0 0, 100% 0, 100% 100%)')) return

    let seed = 92781
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return seed / 4294967296
    }

    const skyStars = Array.from({ length: 250 }, (_, index) => ({
      x: random(), y: random(), light: random(), color: index % 5 ? '#a4bbf8' : '#bc92f8',
    }))
    const dust = Array.from({ length: 290 }, () => {
      const x = random()
      return { x, y: .56 - x * .32 + (random() + random() + random() - 1.5) * .26, mass: random() }
    })
    const debris = Array.from({ length: 72 }, (_, index) => {
      const angle = random() * Math.PI * 2
      return {
        x: Math.cos(angle), y: Math.sin(angle), travel: .25 + random() * .78,
        delay: random() * .37, size: 1 + Math.floor(random() * 4),
        color: ['#9ce6fc', '#e595dd', '#a088e3'][index % 3],
      }
    })
    const flightColors = ['#79d5fd', '#aaa3ff', '#d3dcff', '#7e9cfa', '#e592ed']
    const flightStars = Array.from({ length: 230 }, () => {
      const angle = random() * Math.PI * 2
      const radius = .25 + .94 * Math.sqrt(random())
      return {
        x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, depth: random(),
        light: .32 + .68 * random(), size: .55 + 1.35 * random(),
        color: flightColors[Math.floor(random() * flightColors.length)],
      }
    })
    const apertureSteps = [.60, .73, .86, .94, .98, 1, .97, .92, .81, .72, .59]
    const first = .10 + .055 * Math.random()
    const last = .49 + .068 * Math.random()
    const middleFraction = (Math.random() < .5 ? .28 : .66) + .06 * Math.random()
    const beats = [first, first + (last - first) * middleFraction, last].map(center => ({
      center, radius: .019 + .010 * Math.random(), strength: .74 + .26 * Math.random(),
    }))
    let width = 0
    let height = 0
    let centerX = 0
    let centerY = 0
    let artScale = 1

    function resizeLayers() {
      width = overlay.clientWidth
      height = overlay.clientHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      stars.width = flight.width = Math.round(width * dpr)
      stars.height = flight.height = Math.round(height * dpr)
      sky.setTransform(dpr, 0, 0, dpr, 0, 0)
      space.setTransform(dpr, 0, 0, dpr, 0, 0)
      const surface = overlay.getBoundingClientRect()
      const sprite = visual.getBoundingClientRect()
      artScale = sprite.width / art.width
      centerX = width / 2
      centerY = sprite.top - surface.top + 78 * artScale
      for (const mote of dust) {
        sky.globalAlpha = .07 + mote.mass * .13
        sky.fillStyle = '#6969d3'
        const size = mote.mass > .92 ? 3 : 1
        sky.fillRect(Math.round(mote.x * width), Math.round(mote.y * height), size, size)
      }
      for (const star of skyStars) {
        sky.fillStyle = star.color
        sky.globalAlpha = .11 + star.light * .53
        const x = Math.round(star.x * width)
        const y = Math.round(star.y * height)
        const size = star.light > .95 ? 3 : star.light > .75 ? 2 : 1
        sky.fillRect(x, y, size, size)
        if (star.light > .988) {
          sky.fillRect(x - 2, y + 1, 7, 1)
          sky.fillRect(x + 1, y - 2, 1, 7)
        }
      }
      sky.globalAlpha = 1
    }

    function trace(points, color, thickness = 1) {
      scene.beginPath()
      scene.moveTo(...points[0])
      for (const point of points.slice(1)) scene.lineTo(...point)
      scene.lineWidth = thickness
      scene.strokeStyle = color
      scene.stroke()
    }

    function drawGate(t, release, glitch) {
      if (!logo.complete || !logo.naturalWidth) return
      scene.clearRect(0, 0, art.width, art.height)
      scene.imageSmoothingEnabled = false
      const spread = Math.round(release * 22)
      trace([[30 - spread, 81], [48 - spread, 81], [48 - spread, 66], [62 - spread, 66]], '#489bb27e')
      trace([[194 + spread, 75], [176 + spread, 75], [176 + spread, 90], [162 + spread, 90]], '#b75faf7e')
      for (const [index, inset] of [0, 5, 11, 17].entries()) {
        const outer = 52 - inset
        const inner = outer - 13
        const top = 25 + inset
        const bottom = 131 - inset
        const points = [[0, top], [inner, top], [inner, top + 13], [outer, top + 13],
          [outer, bottom - 13], [inner, bottom - 13], [inner, bottom], [0, bottom]]
        const color = ['#4a3678', '#8b6ac5', '#634d9e', '#34325d'][index]
        const offset = Math.round(release * (12 + index * 5))
        for (const side of [-1, 1]) {
          trace(points.map(([x, y]) => [112 + (x + offset) * side, y]), color, index === 1 ? 2 : 1)
        }
      }
      trace([[67 - spread, 54], [67 - spread, 43], [80 - spread, 43], [80 - spread, 30], [98 - spread, 30]], '#5eacc4', 2)
      trace([[157 + spread, 102], [157 + spread, 113], [144 + spread, 113], [144 + spread, 126], [126 + spread, 126]], '#ba70b8', 2)
      for (const [x, y, size, color] of [[27 - spread, 80, 3, '#8fdbed'], [195 + spread, 74, 3, '#e8a0db'],
        [99 - spread, 29, 2, '#b8eff7'], [123 + spread, 125, 2, '#f8c1ea']]) {
        scene.fillStyle = color
        scene.fillRect(x, y, size, size)
      }
      for (let i = 0; i < 12; i++) {
        const offset = Math.round((t * 28 + i * 10) % 62) + 15
        scene.fillStyle = i % 3 ? '#634b9d' : '#bd9cf0'
        scene.fillRect(112 - offset, 36 + (i * 19) % 82, 2, 2)
        scene.fillRect(112 + offset, 36 + (i * 27) % 82, 2, 2)
      }

      scene.globalAlpha = 1 - release * .82
      if (!glitch) scene.drawImage(logo, 89, 44, 46, 67)
      else {
        const sample = Math.floor(t * 32)
        const cuts = [0, 10, 19, 29, 37, 44, 50, 58, 67]
        const sourceUnit = logo.naturalHeight / 67
        for (let i = 0; i < cuts.length - 1; i++) {
          const row = cuts[i]
          const rows = cuts[i + 1] - row
          const offset = Math.round(glitch * (((i * 17 + sample * 13) % 29) - 14))
          scene.drawImage(logo, 0, row * sourceUnit, logo.naturalWidth, rows * sourceUnit, 89 + offset, 44 + row, 46, rows)
        }
        scene.globalAlpha = glitch
        for (let i = 0; i < 11; i++) {
          const x = 37 + (i * 43 + sample * 29) % 126
          const y = 38 + (i * 17 + sample * 7) % 80
          const span = 5 + (i * 23 + sample * 11) % 24
          scene.fillStyle = ['#77e3f2a6', '#e785daa3', '#9187e76b'][i % 3]
          scene.fillRect(x, y, span, i % 4 ? 1 : 3)
        }
      }
      scene.globalAlpha = 1
      if (!visual.hasAttribute('data-drawn')) visual.setAttribute('data-drawn', '')
    }

    function drawFlight(opening) {
      const span = Math.hypot(width, height)
      const energy = ease(opening / .24) * (1 - ease((opening - .55) / .43))
      const arrival = ease((opening - .46) / .46)
      const viewDepth = 2.18 * ease((opening - .06) / .82)
      const exposure = .96 * energy
      const trailLimit = Math.min(340, .33 * span) * energy
      const glow = space.createRadialGradient(centerX, centerY, 0, centerX, centerY, span * .59)
      glow.addColorStop(0, '#403e84')
      glow.addColorStop(.2, '#242650')
      glow.addColorStop(.51, '#14162b')
      glow.addColorStop(1, '#060912')
      space.globalAlpha = 1 - arrival
      space.fillStyle = glow
      space.fillRect(0, 0, width, height)

      for (let i = 0; i < 4; i++) {
        const depth = (viewDepth * .76 + i / 4) % 1
        const radius = .8 * Math.min(width, height) * (.08 + 1.4 * depth ** 2)
        space.globalAlpha = energy * Math.sin(depth * Math.PI) ** 2 * .28
        space.strokeStyle = i % 2 ? '#a984e6' : '#7bcaef'
        space.lineWidth = 1 + depth * 1.25
        space.setLineDash([radius * .45, radius * .17, radius * .16, radius * .28])
        space.beginPath()
        space.ellipse(centerX, centerY, radius * 1.55, radius, -.23, 0, Math.PI * 2)
        space.stroke()
      }
      space.setLineDash([])

      const count = width < 500 ? 160 : flightStars.length
      for (let index = 0; index < count; index++) {
        const star = flightStars[index]
        const shifted = star.depth - viewDepth
        const slice = shifted - Math.floor(shifted)
        const depth = .14 + 1.8 * slice
        const fade = ease(slice / .085) * ease((1 - slice) / .14)
        const dx = star.x * width * .56 / depth
        const dy = star.y * height * .56 / depth
        const distance = Math.hypot(dx, dy)
        const length = Math.min(trailLimit, distance * exposure / (depth + exposure))
        const tail = 1 - length / distance
        const headX = centerX + dx
        const headY = centerY + dy
        const tailX = centerX + dx * tail
        const tailY = centerY + dy * tail
        if (Math.min(headX, tailX) > width + 3 || Math.max(headX, tailX) < -3 ||
            Math.min(headY, tailY) > height + 3 || Math.max(headY, tailY) < -3) continue
        space.globalAlpha = fade * star.light * energy
        if (length > 9) {
          const trail = space.createLinearGradient(tailX, tailY, headX, headY)
          trail.addColorStop(0, '#879bff00')
          trail.addColorStop(.64, star.color + '91')
          trail.addColorStop(1, star.color)
          space.strokeStyle = trail
          space.lineWidth = star.size * (.55 + Math.min(1.3, .48 / depth))
          space.beginPath()
          space.moveTo(tailX, tailY)
          space.lineTo(headX, headY)
          space.stroke()
        }
        space.fillStyle = star.color
        space.fillRect(Math.round(headX), Math.round(headY), star.size, star.size)
      }
    }

    function openGate(opening) {
      const radiusX = 14 * artScale + Math.max(centerX, width - centerX) * 1.72 * ease(opening / .87)
      const radiusY = 3 * artScale + Math.max(centerY, height - centerY) * 1.13 * ease((opening - .10) / .84)
      const rowHeight = 2 * radiusY / apertureSteps.length
      const boundary = []
      for (const side of [1, -1]) {
        for (let index = 0; index < apertureSteps.length; index++) {
          const row = side === 1 ? index : apertureSteps.length - 1 - index
          const edge = Math.round(centerX + side * radiusX * apertureSteps[row])
          const top = Math.round(centerY - radiusY + (row + (side === 1 ? 0 : 1)) * rowHeight)
          const bottom = Math.round(centerY - radiusY + (row + (side === 1 ? 1 : 0)) * rowHeight)
          boundary.push([edge, top], [edge, bottom])
        }
      }

      space.clearRect(0, 0, width, height)
      const outline = new Path2D()
      outline.moveTo(...boundary[0])
      for (const point of boundary.slice(1)) outline.lineTo(...point)
      outline.closePath()
      space.save()
      space.clip(outline)
      drawFlight(opening)
      space.restore()

      const edgeLight = space.createLinearGradient(centerX - radiusX, centerY, centerX + radiusX, centerY)
      edgeLight.addColorStop(0, '#9aebf8')
      edgeLight.addColorStop(.46, '#779fef')
      edgeLight.addColorStop(1, '#e6a0dc')
      space.globalAlpha = ease(opening / .16) * (1 - ease((opening - .67) / .33))
      space.lineJoin = 'bevel'
      space.strokeStyle = edgeLight
      space.lineWidth = Math.max(1, artScale)
      space.shadowBlur = 12 * artScale
      space.shadowColor = '#8c9aee'
      space.stroke(outline)
      space.shadowBlur = 0

      for (const particle of debris) {
        const age = clamp((opening - particle.delay) / .67)
        if (!age || age === 1) continue
        const travel = 1 - (1 - age) ** 2
        const dx = 39 * artScale + travel * width * .46 * particle.travel
        const dy = 27 * artScale + travel * height * .48 * particle.travel
        const size = Math.max(1, Math.round(particle.size * artScale * (1 - age * .57)))
        space.globalAlpha = Math.sin(age * Math.PI) * .78
        space.fillStyle = particle.color
        space.fillRect(Math.round(centerX + particle.x * dx), Math.round(centerY + particle.y * dy), size * (particle.size > 2 ? 2 : 1), size)
      }
      space.globalAlpha = 1
      const hole = [...boundary, boundary[0]].map(([x, y]) => `${x}px ${y}px`).join(', ')
      screen.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${hole}, 0 0)`
    }

    function draw(waitingTime, departure) {
      if (!width || !height) return
      const t = waitingTime / hold * .6
      const glitch = Math.max(...beats.map(({ center, radius, strength }) => strength * ease(1 - Math.abs(t - center) / radius)))
      const release = ease(departure / .57)
      drawGate(t, release, glitch)
      if (!departure) return
      consolePanel.style.opacity = 1 - ease((departure - .12) / .61)
      const opening = clamp((departure - .14) / .86)
      if (!opening) return
      flight.hidden = false
      screen.style.opacity = 1 - ease((opening - .65) / .35)
      openGate(opening)
    }

    return { resize: resizeLayers, draw }
  }
})()
