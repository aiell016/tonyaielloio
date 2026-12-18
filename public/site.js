const header = document.querySelector('.site-header')
const button = header.querySelector('.menu-toggle')
const navigation = document.getElementById(button.getAttribute('aria-controls'))

function setMenu(open) {
  navigation.classList.toggle('open', open)
  button.setAttribute('aria-expanded', String(open))
  button.textContent = open ? 'Close menu' : 'Menu'
}
button.addEventListener('click', () => setMenu(button.getAttribute('aria-expanded') !== 'true'))
header.addEventListener('keydown', event => {
  if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
    setMenu(false)
    button.focus()
  }
})
button.hidden = false
header.classList.add('menu-ready')

// Keep anchor links and keyboard focus clear when the navigation wraps or opens.
function measureHeader() {
  document.documentElement.style.setProperty('--header-height', header.offsetHeight + 'px')
}
measureHeader()
if ('ResizeObserver' in window) new ResizeObserver(measureHeader).observe(header)

const copyrightYear = document.getElementById('copyright-year')
function refreshCopyrightYear() {
  const now = new Date()
  copyrightYear.textContent = String(now.getFullYear())
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  window.setTimeout(refreshCopyrightYear, midnight - now)
}
refreshCopyrightYear()

// Count interest from the public portfolio without instrumenting private applications.
document.addEventListener('click', event => {
  if (location.hostname !== 'tony.aiello.io' || navigator.globalPrivacyControl ||
      navigator.doNotTrack === '1' || typeof window.gtag !== 'function') return
  const a = event.target.closest?.('a[href]')
  if (!a) return
  const u = new URL(a.href, location.href)
  if (u.protocol !== 'https:' || u.search || u.hash) return
  let project
  if (['openarms.stillmatter3d.com', 'oadev.aiello.io'].includes(u.hostname) &&
      ['/', '/dashboard', '/dashboard/'].includes(u.pathname)) project = 'open_arms'
  if (u.hostname === 'projectvolga.stillmatter3d.com' && u.pathname === '/') project = 'volga'
  if (!project) return
  window.gtag('event', 'portfolio_demo_click', {
    send_to: 'G-CLH0V84SHG', project_name: project,
    page_location: 'https://tony.aiello.io/projects/', page_referrer: '',
    page_title: 'Portfolio project demos'
  })
})

document.querySelectorAll('img[src="/media/dj-tonya-homepage.jpg"]').forEach(photo => {
  if (!window.HTMLDialogElement) return
  const trigger = document.createElement('button')
  trigger.type = 'button'
  trigger.className = 'button archive-preview'
  trigger.textContent = 'Full-screen screenshot'
  const link = photo.closest('a')
  if (!link) return
  link.after(trigger)
  const preview = document.createElement('dialog')
  preview.className = 'archive-screen'
  preview.setAttribute('aria-label', 'DJ Tonya homepage screenshot')
  const close = document.createElement('button')
  close.type = 'button'
  close.className = 'button primary'
  close.textContent = 'Close ×'
  const copy = photo.cloneNode()
  copy.loading = 'eager'
  preview.append(close, copy)
  document.body.append(preview)
  trigger.addEventListener('click', () => {
    preview.showModal()
    preview.scrollTop = 0
  })
  close.addEventListener('click', () => preview.close())
})


// Independent walkers follow adjacent intersections across the full visible perspective grid.
const ambientGrid = document.querySelector('.ambient-grid')
if (ambientGrid) {
  const particleCount = 7
  const palette = ['var(--brand-red)', 'var(--highlight)', 'var(--accent)', 'var(--action)']
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const random = values => values[Math.floor(Math.random() * values.length)]
  let walkers = [], step = 64, bottomRow = 1
  const flybyInterval = 2000
  const sparkleLifetime = 10000
  const flybys = [], sparkles = []
  let nextFlyby
  const trails = document.createElement('canvas')
  trails.className = 'grid-sparkles'
  const glow = trails.getContext('2d')
  const sprites = new Map()
  const lines = document.createElement('canvas')
  lines.className = 'grid-lines'
  lines.setAttribute('aria-hidden', 'true')
  ambientGrid.before(lines)
  const ink = lines.getContext('2d')
  const tilt = 55 * Math.PI / 180
  const cosine = Math.cos(tilt)
  let width, height, slope, frame = 0, previousTime = 0

  // Project the original 55-degree plane into ordinary screen coordinates.
  // At screen depth y, columns spread by a factor of 1 + y * slope.
  function drawLines() {
    width = ambientGrid.clientWidth
    height = ambientGrid.clientHeight
    if (!ink || !width || !height) return false
    slope = Math.tan(tilt) / (window.innerHeight * .75)
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    lines.width = Math.round(width * ratio)
    lines.height = Math.round(height * ratio)
    ink.setTransform(lines.width / width, 0, 0, lines.height / height, 0, 0)
    const fade = ink.createLinearGradient(0, 0, 0, height)
    fade.addColorStop(0, 'rgba(86,205,237,0)')
    fade.addColorStop(.16, 'rgba(86,205,237,.22)')
    fade.addColorStop(1, 'rgba(86,205,237,.26)')
    ink.strokeStyle = fade
    ink.lineWidth = 1.4
    ink.beginPath()
    const spread = 1 + height * slope
    const count = Math.ceil(width / (2 * step))
    for (let col = -count; col <= count; col++) {
      ink.moveTo(width / 2 + col * step, 0)
      ink.lineTo(width / 2 + col * step * spread, height)
    }
    bottomRow = Math.ceil(height / (cosine * spread * step))
    for (let row = 1; row < bottomRow; row++) {
      const y = screenY(row * step)
      ink.moveTo(0, y)
      ink.lineTo(width, y)
    }
    ink.stroke()
    return true
  }

  function screenY(depth) {
    return depth * cosine / Math.max(.01, 1 - depth * cosine * slope)
  }

  function edgeColumn(row) {
    // Perspective makes the same cell wider nearer the bottom of the viewport.
    const spread = 1 + screenY(row * step) * slope
    return Math.max(1, Math.ceil((width / 2 + 6) / (step * spread)))
  }

  function takeRandom(items) {
    return items.splice(Math.floor(Math.random() * items.length), 1)[0]
  }

  // Start just outside the grid and return the length of the pass in cells.
  function startCrossing(walker, rows, columns) {
    const direction = random([-1, 1])
    if (rows.length && (!columns.length || Math.random() < .5)) {
      walker.y = takeRandom(rows)
      const edge = edgeColumn(walker.y)
      walker.x = -direction * edge
      walker.dx = direction
      walker.dy = 0
      return edge * 2
    }
    walker.x = takeRandom(columns)
    walker.y = direction > 0 ? 0 : bottomRow
    walker.dx = 0
    walker.dy = direction
    return bottomRow
  }

  // Regular lights enter from the left on the first visible grid rows.
  // Only the fast lights can arrive from any edge.
  function startWalker(walker, delay = 0) {
    walker.y = Math.min(bottomRow - 1, 1 + Math.floor(Math.random() * Math.max(1, bottomRow / 5)))
    walker.x = -edgeColumn(walker.y)
    walker.dx = 1
    walker.dy = 0
    walker.progress = 0
    walker.delay = delay
    walker.speed = .75 + Math.random() * .65
    // Aim for a column near the lower right, allowing for the perspective.
    walker.target = Math.max(0, Math.floor((width / 2 - 6) / (step * (1 + height * slope))))
  }

  function nextIntersection(walker) {
    if (walker.y >= bottomRow || walker.x >= edgeColumn(walker.y)) {
      startWalker(walker)
      return
    }
    const right = walker.target - walker.x
    const down = bottomRow - 1 - walker.y
    // Avoid following a widening column off the left side. Mix right and
    // downward steps until reaching the last visible row, then exit right.
    const canDescend = down > 0 && walker.x > -edgeColumn(walker.y + 1) + 1
    const descend = canDescend && (right <= 0 || Math.random() < down / (down + right))
    walker.dx = descend ? 0 : 1
    walker.dy = descend ? 1 : 0
  }

  function positionWalker(walker, time) {
    const x = (walker.x + walker.dx * walker.progress) * step
    const y = (walker.y + walker.dy * walker.progress) * step
    const top = screenY(y)
    const left = x * (1 + top * slope)
    walker.element.style.transform = 'translate(' + left + 'px,' + top + 'px)'
    walker.element.style.opacity = Math.min(1, Math.max(0, top / (height * .16)))
    if (walker.sprite) leaveSparkles(walker, left + width / 2, top, time)
  }

  // Cache the four-pointed star once per color. Overlapping trails share one
  // canvas so ten seconds of sparkles don't require thousands of DOM nodes.
  function starSprite(color) {
    if (sprites.has(color)) return sprites.get(color)
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = 32
    const context = sprite.getContext('2d')
    const fill = context.createRadialGradient(16, 16, 1.5, 16, 16, 6)
    fill.addColorStop(0, 'white')
    fill.addColorStop(1, color)
    context.fillStyle = fill
    context.fill(new Path2D('M16 0 L19.5 12 L32 16 L19.5 20 L16 32 L12.5 20 L0 16 L12.5 12 Z'))
    sprites.set(color, sprite)
    return sprite
  }

  // Space sparkles along the projected path, independent of frame rate.
  function leaveSparkles(flyby, x, y, time) {
    const dx = x - (flyby.lastX ?? x)
    const dy = y - (flyby.lastY ?? y)
    const distance = Math.hypot(dx, dy)
    const gap = Math.max(8, width / 138)
    while (flyby.nextSpark <= distance) {
      const fraction = flyby.nextSpark / distance
      const left = flyby.lastX + dx * fraction
      const top = flyby.lastY + dy * fraction
      flyby.nextSpark += gap * (.7 + Math.random() * .9)
      if (left < 0 || left > width || top < 0 || top > height) continue
      sparkles.push({
        sprite: flyby.sprite, born: time,
        x: left + Math.random() * 8 - 4, y: top + Math.random() * 8 - 4,
        size: 6 + Math.random() * 8, opacity: Math.min(.95, top / (height * .16)),
        rate: Math.PI / (800 + Math.random() * 900), phase: Math.random() * 2 * Math.PI
      })
    }
    flyby.nextSpark -= distance
    flyby.lastX = x
    flyby.lastY = y
  }

  function drawSparkles(time) {
    if (!sparkles.length) return
    glow.clearRect(0, 0, width, height)
    let expired = 0
    for (const spark of sparkles) {
      const age = time - spark.born
      if (age >= sparkleLifetime) {
        expired++
        continue
      }
      const pulse = .5 + .5 * Math.sin(age * spark.rate + spark.phase)
      const size = spark.size * (.6 + .4 * pulse)
      glow.globalAlpha = spark.opacity * (1 - age / sparkleLifetime) * (.22 + .78 * pulse)
      glow.drawImage(spark.sprite, spark.x - size / 2, spark.y - size / 2, size, size)
    }
    // Sparkles are appended in birth order.
    if (expired) sparkles.splice(0, expired)
  }

  function launchFlybys(time) {
    // Sample tracks and colors without replacement within each group.
    const limit = Math.max(0, Math.floor((width / 2 - 6) / (step * (1 + height * slope))))
    const columns = Array.from({ length: 2 * limit + 1 }, (_, i) => i - limit)
    const rows = Array.from({ length: bottomRow - 1 }, (_, i) => i + 1)
    const colors = [...palette]
    for (let i = 0; i < 3 && (rows.length || columns.length); i++) {
      const element = document.createElement('span')
      element.className = 'grid-particle grid-flyby'
      element.style.color = takeRandom(colors)
      ambientGrid.append(element)
      const flyby = {
        element, sprite: starSprite(getComputedStyle(element).color),
        start: time, duration: 1100 + Math.random() * 600, nextSpark: 1, progress: 0
      }
      flyby.distance = startCrossing(flyby, rows, columns)
      positionWalker(flyby, time)
      flybys.push(flyby)
    }
  }

  function moveFlybys(time) {
    for (let i = flybys.length - 1; i >= 0; i--) {
      const flyby = flybys[i]
      const elapsed = time - flyby.start
      if (elapsed < flybyInterval) {
        flyby.progress = flyby.distance * Math.min(1, elapsed / flyby.duration)
        positionWalker(flyby, time)
      }
      if (elapsed >= flyby.duration) {
        flyby.element.remove()
        flybys.splice(i, 1)
      }
    }
    // Keep a steady cadence, but restart the clock after a long pause.
    if (time >= nextFlyby) {
      launchFlybys(time)
      if (time - nextFlyby > 100) nextFlyby = time
      nextFlyby += flybyInterval
    }
    drawSparkles(time)
  }

  function tick(time) {
    const dt = previousTime ? Math.min((time - previousTime) / 1000, 0.08) : 0
    previousTime = time
    for (const walker of walkers) {
      if (walker.delay > 0) {
        walker.delay -= dt
        continue
      }
      walker.progress += dt * walker.speed
      while (walker.progress >= 1) {
        walker.progress -= 1
        walker.x += walker.dx
        walker.y += walker.dy
        nextIntersection(walker)
      }
      positionWalker(walker)
    }
    if (glow) moveFlybys(time)
    frame = window.requestAnimationFrame(tick)
  }

  function restartWalkers() {
    if (frame) window.cancelAnimationFrame(frame)
    frame = 0
    previousTime = 0
    ambientGrid.replaceChildren()
    walkers = []
    flybys.length = sparkles.length = 0
    nextFlyby = performance.now() + flybyInterval
    const gridStyle = getComputedStyle(ambientGrid)
    step = parseFloat(gridStyle.getPropertyValue('--grid-step')) || 64
    if (!drawLines() || motion.matches) return
    if (glow) {
      trails.width = lines.width
      trails.height = lines.height
      glow.setTransform(trails.width / width, 0, 0, trails.height / height, 0, 0)
      ambientGrid.append(trails)
    }
    // Draw without replacement so every accent is represented.
    const colors = [...palette, ...palette]
    for (let i = 0; i < particleCount; i++) {
      const element = document.createElement('span')
      element.className = 'grid-particle'
      element.style.color = takeRandom(colors)
      ambientGrid.append(element)
      const walker = { element }
      startWalker(walker, i * .95)
      positionWalker(walker)
      walkers.push(walker)
    }
    frame = window.requestAnimationFrame(tick)
  }

  lines.addEventListener('contextrestored', restartWalkers)
  restartWalkers()
  window.addEventListener('resize', restartWalkers)
  motion.addEventListener('change', restartWalkers)
}
