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


// Four independent walkers follow adjacent intersections across the full visible perspective grid.
const ambientGrid = document.querySelector('.ambient-grid')
if (ambientGrid) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  const random = values => values[Math.floor(Math.random() * values.length)]
  let walkers = [], step = 64, bottomRow = 1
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

  function nextIntersection(walker, preferredAxis) {
    const forward = directions.filter(([dx, dy]) => dx !== -walker.dx || dy !== -walker.dy)
    const preferred = preferredAxis === 'horizontal' ? forward.filter(([dx]) => dx !== 0)
      : preferredAxis === 'vertical' ? forward.filter(([, dy]) => dy !== 0) : []
    const [dx, dy] = random(preferred.length ? preferred : forward)
    walker.dx = dx
    walker.dy = dy
  }

  function wrapAtEdge(walker) {
    // Wrap on intersections just outside the viewport; never cut diagonally across a cell.
    let wrapped = false
    if (walker.y >= bottomRow && walker.dy > 0) {
      walker.y = 0
      wrapped = true
    } else if (walker.y < 0) {
      walker.y = bottomRow
      wrapped = true
    }
    const edge = edgeColumn(walker.y)
    if (walker.x >= edge && (walker.dx > 0 || walker.x > edge)) {
      walker.x = -edge
      wrapped = true
    } else if (walker.x <= -edge && (walker.dx < 0 || walker.x < -edge)) {
      walker.x = edge
      wrapped = true
    }
    return wrapped
  }

  function positionWalker(walker) {
    const x = (walker.x + walker.dx * walker.progress) * step
    const y = (walker.y + walker.dy * walker.progress) * step
    const top = screenY(y)
    walker.element.style.transform = 'translate(' + x * (1 + top * slope) + 'px,' + top + 'px)'
    walker.element.style.opacity = Math.min(1, Math.max(0, top / (height * .16)))
  }

  function tick(time) {
    const dt = previousTime ? Math.min((time - previousTime) / 1000, 0.08) : 0
    previousTime = time
    for (const walker of walkers) {
      walker.progress += dt * walker.speed
      while (walker.progress >= 1) {
        walker.progress -= 1
        walker.x += walker.dx
        walker.y += walker.dy
        // Keep moving in the same direction immediately after crossing an edge.
        if (!wrapAtEdge(walker)) nextIntersection(walker)
      }
      positionWalker(walker)
    }
    frame = window.requestAnimationFrame(tick)
  }

  function restartWalkers() {
    if (frame) window.cancelAnimationFrame(frame)
    frame = 0
    previousTime = 0
    ambientGrid.replaceChildren()
    walkers = []
    const gridStyle = getComputedStyle(ambientGrid)
    step = parseFloat(gridStyle.getPropertyValue('--grid-step')) || 64
    if (!drawLines() || motion.matches) return
    for (let i = 0; i < 4; i++) {
      const element = document.createElement('span')
      element.className = 'grid-particle'
      ambientGrid.append(element)
      const y = Math.min(bottomRow - 1, Math.floor((i + Math.random()) * bottomRow / 4))
      const edge = edgeColumn(y)
      const walker = {
        element, x: Math.round(-edge + 1 + (2 * (edge - 1) * i / 3)),
        y, dx: 0, dy: 0, progress: Math.random(),
        speed: .75 + Math.random() * .65
      }
      nextIntersection(walker, i % 2 === 0 ? 'horizontal' : 'vertical')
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
