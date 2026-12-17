(() => {
  const form = document.getElementById('workshop-form')
  if (!form) return
  const contact = form.dataset.kind === 'contact'
  const status = document.getElementById('workshop-status')
  const submit = document.getElementById('workshop-submit')
  const endpoint = '/workshop-inquiry.php'
  let csrf = '', widget = null, verified = false, sending = false
  const say = message => { status.textContent = message }
  const toggle = () => { submit.disabled = !verified || sending }
  document.querySelectorAll('.workshop-cta').forEach(link => link.addEventListener('click', () => {
    form.elements.package.value = link.dataset.package
  }))
  async function getConfig() {
    const res = await fetch(endpoint, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } })
    if (!res.ok) throw new Error('Configuration unavailable')
    const config = await res.json()
    if (!config.ready || typeof config.siteKey !== 'string' || typeof config.csrf !== 'string') throw new Error('Not configured')
    return config
  }
  async function start() {
    try {
      const config = await getConfig()
      csrf = config.csrf
      const script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.onload = () => {
        widget = window.turnstile.render('#workshop-captcha', {
          sitekey: config.siteKey, action: 'workshop_inquiry', theme: 'auto',
          callback: () => { verified = true; toggle() },
          'expired-callback': () => { verified = false; toggle() },
          'error-callback': () => { verified = false; toggle(); say('Verification unavailable. Please refresh and try again.') }
        })
        form.hidden = false
        say(contact ? 'All fields are required.' : 'Please complete the details below and the free anti-spam verification.')
      }
      script.onerror = () => say('Verification is unavailable. Please contact me on LinkedIn or try again later.')
      document.head.appendChild(script)
    } catch {
      // Keep inquiry inputs hidden until the private mail and verification configuration is valid.
      // Preserve the server-rendered alternate contact link.
    }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (!form.reportValidity() || !verified || sending || widget === null) return
    const fields = new FormData(form)
    const payload = Object.fromEntries(['name','company','email','phone','package','participants','delivery','location','dates','budget','objectives','environment','requirements','website'].map(key => [key, fields.get(key) || '']))
    if (contact) payload.kind = 'contact'
    payload.topics = fields.getAll('topics')
    payload.consent = fields.get('consent') === 'on'
    payload.csrf = csrf
    payload.token = window.turnstile.getResponse(widget)
    if (!payload.token) { say('Please complete the verification again.'); return }
    sending = true; toggle(); say('Sending your inquiry…')
    try {
      const response = await fetch(endpoint, { method: 'POST', credentials: 'same-origin', headers: {'Content-Type':'application/json', Accept:'application/json'}, body: JSON.stringify(payload) })
      const outcome = await response.json()
      if (!response.ok || !outcome.ok) {
        say(outcome.message || 'Your inquiry was not sent. Please try again.')
        return
      }
      form.reset(); form.hidden = true
      say(contact ? 'Thank you. Your message has been accepted for email delivery.' : 'Thank you. Your workshop inquiry has been accepted for email delivery. It is not a confirmed booking.')
    } catch {
      say('We could not confirm that your inquiry was sent. Please try again later or contact me on LinkedIn.')
    } finally {
      sending = false; verified = false; toggle()
      if (!form.hidden && widget !== null) window.turnstile.reset(widget)
    }
  })
  start()
})()
