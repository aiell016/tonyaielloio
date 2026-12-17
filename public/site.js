const header = document.querySelector('.site-header')
const button = header.querySelector('.menu-toggle')
const navigation = document.getElementById(button.getAttribute('aria-controls'))

const consultingNav = navigation.querySelector('.consulting-nav')
const consultingToggle = consultingNav.querySelector('.consulting-toggle')
const consultingMenu = document.getElementById('consulting-submenu')
function showWorkshops(open) {
  consultingMenu.hidden = !open
  consultingToggle.setAttribute('aria-expanded', String(open))
  if (open) {
    consultingMenu.style.removeProperty('left')
    const edge = consultingMenu.getBoundingClientRect()
    const shift = Math.max(10 - edge.left, Math.min(0, document.documentElement.clientWidth - edge.right - 10))
    consultingMenu.style.left = shift + 'px'
  }
}
consultingNav.addEventListener('pointerenter', event => {
  if (event.pointerType === 'mouse') showWorkshops(true)
})
consultingNav.addEventListener('pointerleave', event => {
  if (event.pointerType === 'mouse' && !consultingMenu.contains(document.activeElement)) showWorkshops(false)
})
consultingToggle.addEventListener('click', () => showWorkshops(consultingMenu.hidden))
consultingNav.addEventListener('focusout', event => {
  if (!consultingNav.contains(event.relatedTarget)) showWorkshops(false)
})
document.addEventListener('pointerdown', event => {
  if (!consultingNav.contains(event.target)) showWorkshops(false)
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !consultingMenu.hidden) {
    if (consultingNav.contains(document.activeElement)) consultingToggle.focus()
    showWorkshops(false)
    event.stopPropagation()
  }
},true)
function setMenu(open) {
  if(!open) showWorkshops(false)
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
  let projection = null, frame = 0, previousTime = 0

  function edgeColumn(row) {
    // Perspective makes the same cell wider nearer the bottom of the viewport.
    const w = Math.max(.01, 1 + (projection ? projection.m24 * row * step : 0))
    return Math.max(1, Math.ceil((window.innerWidth / 2 + 6) * w / step))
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
    walker.element.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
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
    if (motion.matches) return
    const gridStyle = getComputedStyle(ambientGrid)
    step = parseFloat(gridStyle.getPropertyValue('--grid-step')) || 64
    projection = typeof DOMMatrixReadOnly === 'function' ? new DOMMatrixReadOnly(gridStyle.transform) : null
    const remaining = Math.max(0, window.innerHeight - ambientGrid.offsetTop)
    const denominator = projection ? projection.m22 - remaining * projection.m24 : 1
    const visibleDepth = denominator > 0 ? remaining / denominator : ambientGrid.clientHeight
    bottomRow = Math.max(1, Math.min(Math.floor(ambientGrid.clientHeight / step), Math.ceil(visibleDepth / step)))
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

  restartWalkers()
  window.addEventListener('resize', restartWalkers)
  motion.addEventListener('change', restartWalkers)
}
