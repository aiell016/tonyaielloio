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
    form.elements.package.onchange?.()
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
      if(box) draw(config.calendar)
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
        if(response.status===409 && box){selected='';draw((await getConfig()).calendar)}
        say(outcome.message || 'Your inquiry was not sent. Please try again.')
        return
      }
      form.reset(); form.hidden = true
      say(outcome.held ? 'Your selected dates are held for 24 hours pending approval.' : contact ? 'Thank you. Your message has been accepted for email delivery.' : 'Thank you. Your workshop inquiry has been accepted for email delivery. It is not a confirmed booking.')
    } catch {
      say('We could not confirm that your inquiry was sent. Please try again later or contact me on LinkedIn.')
    } finally {
      sending = false; verified = false; toggle()
      if (!form.hidden && widget !== null) window.turnstile.reset(widget)
    }
  })
  let calendar, selected = ''
  const box = document.querySelector('#summer')
  function draw(data) {
    if (!box) return
    calendar = data
    const format = form.elements.package.value
    const ranges = data.starts[format] || {}
    if (!ranges[selected]) selected = ''
    form.elements.dates.value = selected
    const chosen = ranges[selected] || []
    box.replaceChildren()
    for (let m=4;m<=7;m++) {
      const grid = document.createElement('div')
      const month = new Date(2027,m,1)
      const name = month.toLocaleString('en-US',{month:'long'})
      grid.innerHTML = '<strong>'+name+' 2027</strong>' + 'Su Mo Tu We Th Fr Sa'.split(' ').map(x=>'<small>'+x+'</small>').join('')
      for (let i=1;i<=new Date(2027,m+1,0).getDate();i++) {
        const date = '2027-0'+(m+1)+'-'+String(i).padStart(2,'0')
        const b=document.createElement('button')
        b.type='button'
        if(i===1) b.style.gridColumnStart=month.getDay()+1
        b.dataset.date=date; b.textContent=i
        b.className=chosen.includes(date)?'Chosen':data.days[date]
        b.disabled=!ranges[date]
        b.title=name+' '+i+', '+b.className+(ranges[date]?', select start':'')
        b.setAttribute('aria-label',b.title)
        b.onclick=()=>{ selected=date; draw(data); box.querySelectorAll('button')[Math.round((Date.parse(date)-Date.parse('2027-05-01'))/86400000)].focus() }
        grid.append(b)
      }
      box.append(grid)
    }
    document.querySelector('#selection').textContent=!Object.values(data.days).includes('Open') ? 'No dates are open for reservation yet. You can still send an inquiry with your preferred dates under Other requirements.' : format==='Custom program' ? 'Suggest your preferred dates under Other requirements. Custom schedules are arranged by consultation.' : selected ? 'Selected • '+chosen.map(d=>d.slice(5).replace('-','/')).join(', ') : 'Choose a format and an outlined start date, or send an inquiry without dates.'
    submit.textContent=selected?'Submit and hold dates':'Send workshop inquiry'
  }
  if(box) {
    form.elements.package.onchange=()=>{selected=''; if(calendar) draw(calendar)}
    document.querySelector('#clearDates').onclick=form.elements.package.onchange
    setInterval(async()=>{if(!document.hidden && !sending && !form.hidden && !selected) try {const c=await getConfig();csrf=c.csrf;draw(c.calendar)} catch {}},60000)
  }
  if(box && location.hash==='#manage') {
    const panel=document.createElement('section')
    form.before(panel)
    panel.innerHTML='<h3>Manage availability · Central time</h3><label>Access key <input type="password" autocomplete="off"></label><button type="button">Load schedule</button><p>Block dates and daily hours</p><label>First <input type="date" min="2027-05-01" max="2027-08-31"></label><label>Last <input type="date" min="2027-05-01" max="2027-08-31"></label><label>From <input type="time" value="09:00"></label><label>To <input type="time" value="17:00"></label><button type="button">Block</button><p>Lavender · Booked or held / Peach · Partial block / Slate · Unavailable</p><div></div>'
    const [key,first,last,from,to]=panel.querySelectorAll('input')
    const list=panel.querySelector('div')
    async function manage(action,id='') {
      try {
        csrf=(await getConfig()).csrf
        const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({csrf,key:key.value,manage:action,id,first:first.value,last:last.value||first.value,from:from.value,to:to.value})})
        const result=await res.json()
        if(!res.ok) return say(result.message)
        say('Schedule loaded.')
        panel.insertBefore(box,list)
        draw(result.calendar)
        box.querySelectorAll('button').forEach(b=>{b.disabled=false;b.onclick=()=>{first.value=last.value=b.dataset.date}})
        list.replaceChildren()
        for(const [ref,r] of Object.entries(result.rows)){
          const line=document.createElement('p')
          line.textContent=r.days.join(', ')+' • '+(r.type==='block'?r.from+'–'+r.to:r.type+' '+ref+(r.expires?' held until '+new Date(r.expires*1000).toLocaleString():' booked'))
          for(const op of r.expires?['confirm','release']:['release']){
            const b=document.createElement('button')
            b.textContent=op
            b.onclick=()=>{if(window.confirm(op+' these dates?')) manage(op,ref)}
            line.append(' ',b)
          }
          list.append(line)
        }
      } catch {say('Could not verify the schedule. Reload before retrying.')}
    }
    const [reload,block]=panel.querySelectorAll('button')
    reload.onclick=()=>manage('list')
    block.onclick=()=>manage('block')
    return
  }
  start()
})()
