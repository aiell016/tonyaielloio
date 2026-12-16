const film = document.getElementById('la-cage-film')
const filmToggle = document.querySelector('.playback-toggle')
const filmLink = document.querySelector('.film-link')
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')

function updateFilmControl() {
  filmToggle.textContent = film.paused ? 'Play background video' : 'Pause background video'
}

function playFilm() {
  film.parentElement.classList.add('motion-enabled')
  film.muted = true
  film.play().catch(updateFilmControl)
}

function applyMotionPreference() {
  film.autoplay = !motionPreference.matches
  if (motionPreference.matches) {
    film.pause()
    film.parentElement.classList.remove('motion-enabled')
  } else {
    playFilm()
  }
  updateFilmControl()
}

function showFilmLink() {
  filmToggle.hidden = true
  filmLink.hidden = false
}

film.addEventListener('play', updateFilmControl)
film.addEventListener('pause', updateFilmControl)
film.addEventListener('error', showFilmLink)
film.querySelector('source:last-child').addEventListener('error', showFilmLink)
filmToggle.addEventListener('click', () => {
  if (film.paused) playFilm()
  else film.pause()
})
motionPreference.addEventListener('change', applyMotionPreference)

filmToggle.hidden = false
filmLink.hidden = false
if (film.error || film.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) showFilmLink()
else applyMotionPreference()
