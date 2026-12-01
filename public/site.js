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

const copyrightYear = document.getElementById('copyright-year')
function refreshCopyrightYear() {
  const now = new Date()
  copyrightYear.textContent = String(now.getFullYear())
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  window.setTimeout(refreshCopyrightYear, midnight - now)
}
refreshCopyrightYear()

const biographyVideo = document.getElementById('biography-video')
if (biographyVideo) {
  const toggle = document.querySelector('.playback-toggle')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let wantsPlayback = !reducedMotion.matches

  function updateControl() {
    toggle.textContent = biographyVideo.paused ? 'Play background video' : 'Pause background video'
  }

  function setPlayback(play) {
    wantsPlayback = play
    biographyVideo.autoplay = play
    if (play) {
      if (!biographyVideo.hasAttribute('src')) {
        biographyVideo.src = biographyVideo.canPlayType('video/webm; codecs="vp9"')
          ? biographyVideo.dataset.webm : biographyVideo.dataset.mp4
      }
      biographyVideo.play().catch(updateControl)
    } else {
      biographyVideo.pause()
    }
    updateControl()
  }

  biographyVideo.addEventListener('play', updateControl)
  biographyVideo.addEventListener('pause', updateControl)
  biographyVideo.addEventListener('error', () => {
    if (biographyVideo.getAttribute('src') === biographyVideo.dataset.webm) {
      biographyVideo.src = biographyVideo.dataset.mp4
      setPlayback(wantsPlayback)
    } else {
      biographyVideo.hidden = true
      toggle.hidden = true
    }
  })
  toggle.addEventListener('click', () => setPlayback(biographyVideo.paused))
  reducedMotion.addEventListener('change', event => setPlayback(!event.matches))
  biographyVideo.muted = true
  toggle.hidden = false
  setPlayback(wantsPlayback)
}
