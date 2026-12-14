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
