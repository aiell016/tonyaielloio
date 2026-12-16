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


// Four independent walkers travel only between adjacent intersections of the perspective grid.
const ambientGrid = document.querySelector('.ambient-grid')
if (ambientGrid) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  const random = values => values[Math.floor(Math.random() * values.length)]
  let walkers = [], step = 64, columns = 3, firstRow = 1, lastRow = 4
  let frame = 0, previousTime = 0

  function nextIntersection(walker, preferredAxis) {
    // The path consists exclusively of one-cell horizontal or vertical segments.
    const allowed = directions.filter(([dx, dy]) => {
      const x = walker.x + dx, y = walker.y + dy
      return Math.abs(x) <= columns && y >= firstRow && y <= lastRow
    })
    const forward = allowed.filter(([dx, dy]) => dx !== -walker.dx || dy !== -walker.dy)
    const pool = forward.length ? forward : allowed
    const preferred = preferredAxis === 'horizontal' ? pool.filter(([dx]) => dx !== 0)
      : preferredAxis === 'vertical' ? pool.filter(([, dy]) => dy !== 0) : []
    const [dx, dy] = random(preferred.length ? preferred : pool)
    walker.dx = dx
    walker.dy = dy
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
        nextIntersection(walker)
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
    step = parseFloat(getComputedStyle(ambientGrid).getPropertyValue('--grid-step')) || 64
    columns = Math.max(1, Math.min(6, Math.floor(window.innerWidth * .35 / step)))
    firstRow = Math.max(0, Math.floor(ambientGrid.clientHeight * .15 / step))
    lastRow = Math.max(firstRow + 1, Math.floor(ambientGrid.clientHeight * .88 / step))
    for (let i = 0; i < 4; i++) {
      const element = document.createElement('span')
      element.className = 'grid-particle'
      ambientGrid.append(element)
      const walker = {
        element, x: Math.round(-columns + (2 * columns * i / 3)),
        y: firstRow + Math.floor(Math.random() * (lastRow - firstRow + 1)),
        dx: 0, dy: 0, progress: Math.random(),
        speed: .75 + Math.random() * .65
      }
      // Start some horizontally and others vertically; subsequent turns are independent.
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
