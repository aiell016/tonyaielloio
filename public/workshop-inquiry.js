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
    if (document.getElementById('inquiry')?.hidden) { link.href='/consulting/workshops/#inquiry';return }
    form.elements.package.value = link.dataset.package
    form.elements.package.onchange?.()
  }))
  if (!contact) {
    const links=Array.from(document.querySelectorAll('.topic-link'))
    const requested=new URLSearchParams(location.search).get('topic')
    const index=links.findIndex(a=>a.pathname==='/consulting/workshops/'+requested+'/')
    if(index>=0) {
      const inputs=form.querySelectorAll('input[name="topics"]')
      if(inputs[index]) inputs[index].checked=true
    }
    for (const link of links) {
      const item=link.parentElement
      const tip=item.querySelector('[role="tooltip"]')
      function positionTip() {
        item.classList.remove('dismissed')
        tip.style.left='0px'
        tip.classList.remove('above')
        const rect=tip.getBoundingClientRect()
        const shift=Math.max(12-rect.left,Math.min(0,window.innerWidth-rect.right-12))
        tip.style.left=shift+'px'
        if (rect.bottom>window.innerHeight-12 && link.getBoundingClientRect().top>rect.height+12) tip.classList.add('above')
      }
      item.addEventListener('mouseenter',positionTip)
      link.addEventListener('focus',positionTip)
      document.addEventListener('keydown',event=>{if(event.key==='Escape') item.classList.add('dismissed')})
    }
  }
  async function getConfig(view=false) {
    const headers={Accept:'application/json'}
    if (view) {
      headers['X-Workshop-View']='1'
      if(document.referrer) try { headers['X-Workshop-Source']=new URL(document.referrer).hostname } catch {}
    }
    const res = await fetch(endpoint, { credentials: 'same-origin', cache: 'no-store', headers })
    if (!res.ok) throw new Error('Configuration unavailable')
    const config = await res.json()
    if (!config.ready || typeof config.siteKey !== 'string' || typeof config.csrf !== 'string') throw new Error('Not configured')
    return config
  }
  async function start() {
    try {
      const config = await getConfig(!contact && !!box)
      csrf = config.csrf
      if(box) draw(config.calendar)
      const script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.onload = () => {
        widget = window.turnstile.render('#workshop-captcha', {
          sitekey: config.siteKey, action: 'workshop_inquiry', theme: 'auto',
          size: !contact && window.innerWidth < 365 ? 'compact' : 'normal',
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
      payload.csrf=(await getConfig()).csrf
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
  if (box) {
    const interest=form.querySelector('.workshop-interest')
    if(interest) {
      const first=interest.querySelector('label')
      for(const slug of ['introduction-to-ai-tools','cybersecurity-fundamentals']) {
        const label=interest.querySelector('[data-topic="'+slug+'"]')?.closest('label')
        if(label && first) interest.insertBefore(label,first)
      }
    }
    const help=Array.from(form.querySelectorAll('p')).find(p=>p.textContent.includes('Choose a format, then select'))
    if(help) help.textContent='Click an open day to select its full program. Friday through Sunday defaults to a weekend retreat. Click an available weekend to switch to a retreat, or Monday through Thursday to switch back to a week. Click the following Monday to extend one week to two. Only submitting the form places a hold.'
  }
  // Only offer complete ranges returned by the reservation service.
  function programForDay(data, format, date, selected) {
    if (data.days[date] !== 'Open' || format === 'Custom program') return null
    const one = 'One-week program', two = 'Two-week intensive', weekend = 'Weekend retreat'
    if (format === one && selected && data.starts[two]?.[selected]?.[5] === date)
      return { format: two, start: selected, extend: true }
    // Once a range is selected, let an open weekend or weekday change the format.
    const choices = selected ? [weekend, format === two ? two : one]
      : [one, weekend, two].includes(format) ? [format] : [weekend, one]
    for (const key of choices) {
      const ranges = data.starts[key] || {}
      if (ranges[date]) return { format: key, start: date }
      for (const [start, days] of Object.entries(ranges))
        if (days.includes(date)) return { format: key, start }
    }
    return null
  }
  function draw(data) {
    if (!box) return
    calendar = data
    const format = form.elements.package.value
    const customNote = document.getElementById('custom-program-note')
    if (customNote) customNote.hidden = format !== 'Custom program'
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
        const highlighted=chosen.includes(date)
        b.className=highlighted?'Chosen':data.days[date]
        const choice=programForDay(data,format,date,selected)
        const clear=highlighted && (!choice || choice.format===format)
        b.disabled=data.days[date]!=='Open'
        const hint=format==='Custom program' ? 'Suggest this date under Other requirements.' :
          'No complete program fits this date with the current format. Try another format or include your preferred date under Other requirements.'
        b.title=name+' '+i+', '+b.className+(clear?', clear selection':choice?.extend?', extend to two weeks':choice?', '+choice.format+' starting '+choice.start:b.disabled?'':', '+hint)
        b.setAttribute('aria-label',b.title)
        if(!b.disabled) b.setAttribute('aria-pressed',String(highlighted))
        b.onclick=()=>{
          if(sending) return
          if (!highlighted && !choice) {
            document.querySelector('#selection').textContent=name+' '+i+', 2027. '+hint+(selected?' Your existing selection is unchanged.':'')
            return
          }
          const focusDate=date
          if(!clear) form.elements.package.value=choice.format
          selected=clear?'':choice.start
          draw(data)
          box.querySelector('[data-date="'+focusDate+'"]')?.focus({preventScroll:true})
        }
        grid.append(b)
      }
      box.append(grid)
    }
    document.querySelector('#selection').textContent=!Object.values(data.days).includes('Open') ? 'No dates are open for reservation yet. You can still send an inquiry with your preferred dates under Other requirements.' : format==='Custom program' ? 'Suggest your preferred dates under Other requirements. Custom schedules are arranged by consultation.' : selected ? format+' • '+chosen.map(d=>d.slice(5).replace('-','/')).join(', ')+'. Use Clear dates to reset the dates and workshop format.' : 'Select an open day for your program, or send an inquiry without dates.'
    submit.textContent=selected?'Submit and hold dates':'Send workshop inquiry'
  }
  if(box) {
    form.elements.package.onchange=()=>{if(!calendar?.starts[form.elements.package.value]?.[selected]) selected=''; if(calendar) draw(calendar)}
    document.querySelector('#clearDates').onclick=()=>{
      selected=''
      form.elements.package.value=''
      if(calendar) draw(calendar)
    }
    setInterval(async()=>{if(!document.hidden && !sending && !form.hidden && !selected) try {const c=await getConfig();csrf=c.csrf;draw(c.calendar)} catch {}},60000)
  }
  async function adminPage() {
    const el=id=>document.getElementById(id)
    const panel=el('manage'), login=el('admin-login'), tools=el('admin-tools')
    const block=el('admin-block'), verify=el('admin-verify'), request=el('email-code')
    const note=text=>{el('admin-status').textContent=text}
    const stamp=seconds=>new Date(seconds*1000).toLocaleString('en-US',{timeZone:'America/Chicago',dateStyle:'medium',timeStyle:'short'})
    const button=(parent,label,handler)=>{
      const node=document.createElement('button')
      node.type='button'
      node.className='button secondary'
      node.textContent=label
      node.onclick=handler
      parent.append(node)
    }
    let busy=false, expiry, page=0, captcha=null
    // Capture the color at click time so a single save can include several colors.
    const changes=new Map()
    const save=el('save-days'), undo=el('undo-days'), reset=el('reset-calendar')
    const palette=el('block-colors'), custom=el('custom-block-color'), apply=el('apply-block-color')
    const swatches=palette ? [...palette.querySelectorAll('[data-color]')] : []
    let activeColor=''
    function selectColor(color) {
      activeColor=color
      for(const swatch of swatches) swatch.setAttribute('aria-pressed',String(swatch.dataset.color===color))
      custom?.classList.toggle('active',!swatches.some(s=>s.dataset.color===color))
    }
    for(const swatch of swatches) swatch.onclick=()=>selectColor(swatch.dataset.color)
    if(custom) {
      custom.oninput=custom.onchange=()=>selectColor(custom.value)
      custom.onclick=()=>selectColor(custom.value)
    }
    if(apply) apply.onclick=()=>{
      if(busy)return
      for(const change of changes.values()) if(change.op==='block') {
        change.color=activeColor
        change.paint()
      }
      updateActions()
    }
    function colorName(color) {
      return swatches.find(s=>s.dataset.color===color)?.title || color
    }
    function paintColor(b,color) {
      b.classList.toggle('colored-block',!!color)
      b.style.background=color || ''
      b.style.color=''
      if(!color)return
      // Use relative luminance to keep the date readable on custom colors.
      const [r,g,blue]=color.slice(1).match(/../g).map(pair=>{
        const c=parseInt(pair,16)/255
        return c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4
      })
      b.style.color=(.2126*r+.7152*g+.0722*blue)>.179 ? '#000' : '#fff'
    }
    let current
    function updateReset() {
      if(reset) reset.disabled=busy || !current || (!current.resetSnapshot && !changes.size)
    }
    if(reset) reset.onclick=()=>{
      if(busy || !current)return
      const count=Object.values(current.rows).filter(row=>row.type==='block').length
      const message=count?'Remove '+count+' saved calendar block'+(count===1?'':'s')+' and restore your usual availability?':'Restore your saved availability?'
      if(!window.confirm(message+(changes.size?' Unsaved date changes will be discarded.':'')+' Client holds and bookings will stay reserved.'))return
      if(count) run('resetCalendar',{confirm:true,snapshot:current.resetSnapshot})
      else showCalendar(current)
    }
    function updateActions(message='') {
      updateReset()
      if(!save) return
      save.disabled=undo.disabled=busy || !changes.size
      if(apply) apply.disabled=busy || ![...changes.values()].some(c=>c.op==='block')
      const labels=Array.from(changes).sort().map(([d,{op,color}])=>
        (op==='block'?'Block ':'Reopen ')+d.slice(5).replace('-','/')+(color?' ('+colorName(color)+')':''))
      el('day-summary').textContent=message || (labels.length?'Unsaved changes: '+labels.join(', '):'No unsaved changes.')
    }
    window.addEventListener('beforeunload',e=>{
      if(changes.size){e.preventDefault();e.returnValue=''}
    })
    if(save) {
      el('day-actions').hidden=false
      save.onclick=()=>{
        if(!changes.size || busy)return
        const ops={}, colors={}
        for(const [day,{op,color}] of changes) {
          ops[day]=op
          if(color)colors[day]=color
        }
        run('saveDays',{changes:ops,colors})
      }
      undo.onclick=()=>{if(!busy){changes.clear();showCalendar(current)}}
    }
    panel.hidden=false
    el('inquiry').hidden=true
    panel.scrollIntoView({block:'start'})
    const clearPrivate=()=>{
      clearTimeout(expiry)
      changes.clear()
      current=null
      selectColor('')
      if(custom)custom.value=custom.defaultValue
      updateActions()
      tools.hidden=true
      el('admin-rows').replaceChildren()
      el('visit-list').replaceChildren()
      el('visit-tools').hidden=true
      box.replaceChildren()
      block.reset()
      verify.reset()
    }
    window.addEventListener('pagehide',clearPrivate)
    window.addEventListener('pageshow',e=>{if(e.persisted) location.reload()})
    function showCalendar(result) {
      current=result
      changes.clear()
      updateActions()
      login.hidden=true
      tools.hidden=false
      clearTimeout(expiry)
      expiry=setTimeout(()=>{clearPrivate();location.reload()},Math.max(1,result.until*1000-Date.now()))
      el('admin-grid').append(box)
      draw(result.calendar)
      box.querySelectorAll('button').forEach(b=>{
        const day=b.dataset.date, state=result.calendar.days[day]
        const matches=Object.entries(result.rows).filter(([,r])=>r.days.includes(day) && (r.type!=='block'||(r.from<'17:00' && r.to>'09:00')))
        const [ref,row]=matches[0]||[]
        const reopen=state==='Unavailable' && matches.length===1 && row.type==='block' && row.from==='09:00' && row.to==='17:00'
        b.disabled=!save || !(state==='Open' || reopen)
        const paint=()=>{
          const change=changes.get(day), pending=!!change
          b.className=pending?(reopen?'Open':'Unavailable'):state
          const color=pending?change.color:row?.type==='block' && matches.length===1 ? row.color : ''
          paintColor(b,color)
          b.title=day+' · '+(pending?'Unsaved: '+b.className+' · Click to undo':b.disabled?state:reopen?'Unavailable · Click to reopen':'Open · Click to block')
          if(color)b.title+=' · '+colorName(color)
          b.setAttribute('aria-label',b.title)
          b.setAttribute('aria-pressed',String(pending))
        }
        paint()
        b.onclick=()=>{
          if(busy || b.disabled)return
          if(changes.has(day)) changes.delete(day)
          else changes.set(day,{op:reopen?ref:'block',color:reopen?'':activeColor,paint})
          paint()
          updateActions()
        }
      })
      const list=el('admin-rows')
      list.replaceChildren()
      for(const [ref,r] of Object.entries(result.rows)){
        const line=document.createElement('p')
        const range=r.days.join(', ')
        line.textContent=range+' • '+(r.type==='block'?r.from+'–'+r.to:r.type+' '+ref+(r.expires?' held until '+stamp(r.expires):' booked'))
        if(r.type==='block' && r.color) {
          const swatch=document.createElement('span')
          swatch.className='block-swatch'
          swatch.style.backgroundColor=r.color
          line.prepend(swatch)
          line.append(' · '+colorName(r.color))
        }
        line.append(document.createElement('br'))
        for(const op of r.expires?['confirm','release']:['release']){
          const label=op==='confirm'?'Confirm booking':r.type==='block'?'Remove block':'Release dates'
          button(line,label,()=>{if(window.confirm(label+' for '+range+'?')) run(op,{id:ref})})
        }
        list.append(line)
      }
      if(!list.children.length) list.textContent='No blocks or reservations.'
      note('Signed in until '+stamp(result.until)+' Central.')
    }
    function showLog(result){
      el('visit-tools').hidden=false
      const visits=Object.entries(result.visits)
      page=result.page
      el('retention').value=String(result.days)
      el('older').disabled=!result.more
      el('newer').disabled=!page
      el('visit-count').textContent=visits.length?'Visits '+(page*30+1)+'–'+(page*30+visits.length)+' · newest first':'No visits on this page.'
      const clearLog=el('clear-visits')
      if(clearLog){
        clearLog.disabled=!result.total || !result.snapshot
        clearLog.onclick=()=>{
          if(!busy && confirm('Permanently delete all '+result.total+' workshop visitor log entries across all pages, including any marked Keep? This cannot be undone. Reservations and inquiries are unaffected.'))
            run('clearVisits',{confirm:true,snapshot:result.snapshot})
        }
        if(result.removed)el('visit-count').textContent='Deleted '+result.removed+' visitor log entries.'
      }
      const list=el('visit-list')
      list.replaceChildren()
      for(const [id,v] of visits){
        const card=document.createElement('article')
        const browser=/Edg/i.test(v.ua)?'Edge':/Firefox|FxiOS/i.test(v.ua)?'Firefox':/Chrome|CriOS/i.test(v.ua)?'Chrome':/Safari/i.test(v.ua)?'Safari':'Other'
        const type=/bot|spider|crawl/i.test(v.ua)?'Possible bot':/iPad|Tablet/i.test(v.ua)?'Tablet':/Mobile|Android|iPhone/i.test(v.ua)?'Mobile':'Desktop or other'
        const title=document.createElement('strong')
        title.textContent=stamp(v.at)+' · '+v.ip
        const details=document.createElement('p')
        details.textContent=browser+' · '+type+' · '+(v.source||'Direct or unknown source')+(v.keep?' · Kept':'')
        const ua=document.createElement('small')
        ua.textContent=v.ua
        card.append(title,details,ua,document.createElement('br'))
        list.append(card)
      }
    }
    async function run(manage,extra={}) {
      if(busy) return
      const discard=!['visits','retention','clearVisits','saveDays','resetCalendar'].includes(manage)
      if(discard && changes.size) {
        if(!window.confirm('Discard unsaved date changes and continue?')) return
        showCalendar(current)
      }
      busy=true
      updateReset()
      if(manage==='resetCalendar')note('Restoring availability…')
      if(manage==='saveDays') updateActions('Saving dates…')
      try {
        const c=await getConfig()
        const res=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',
          headers:{'Content-Type':'application/json'},body:JSON.stringify({...extra,csrf:c.csrf,manage})})
        const result=await res.json()
        if(res.status===401){
          clearPrivate()
          login.hidden=false
          note('Sign in to manage the workshop calendar.')
          if(!el('admin-script')){
            const script=document.createElement('script')
            script.id='admin-script'
            script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
            script.onload=()=>{
              captcha=window.turnstile.render('#admin-captcha',{sitekey:c.siteKey,action:'calendar_login',
                callback:()=>{request.disabled=false},
                'expired-callback':()=>{request.disabled=true},
                'error-callback':()=>{request.disabled=true;note('Please reload to retry verification.')}
              })
            }
            script.onerror=()=>note('Unable to load verification. Please refresh.')
            document.head.appendChild(script)
          }
          return
        }
        if(!res.ok){
          note(result.message||'Unable to complete that action.')
          el('admin-status').scrollIntoView({block:'center'})
          return
        }
        if(manage==='send'){
          verify.hidden=false
          note('Check the workshop inbox for your sign-in code.')
          el('admin-code').focus()
        } else if(manage==='logout'){
          clearPrivate()
          location.replace('/consulting/workshops/')
        } else if(result.visits) showLog(result)
        else {
          verify.reset()
          showCalendar(result)
          if(manage==='resetCalendar'){
            block.reset()
            note('Calendar reset. Your usual availability is restored. Client holds and bookings are unchanged.')
          }
          if(manage==='saveDays')updateActions('Changes saved. The public calendar is up to date.')
          if(manage==='block'){block.reset();note('Time blocked. The public calendar now reflects your change.')}
        }
      } catch {
        note('Unable to verify the result. Refresh before retrying.')
      } finally {
        busy=false
        updateReset()
        if(changes.size)updateActions()
        if(manage==='send' && captcha!==null){request.disabled=true;window.turnstile.reset(captcha)}
      }
    }
    request.onclick=()=>run('send',{token:window.turnstile.getResponse(captcha)})
    verify.onsubmit=e=>{e.preventDefault();run('verify',{code:el('admin-code').value})}
    block.onsubmit=e=>{
      e.preventDefault()
      const values=Object.fromEntries(new FormData(block))
      values.last=values.last||values.first
      values.color=activeColor
      run('block',values)
    }
    el('admin-reload').onclick=()=>run('list')
    el('admin-logout').onclick=()=>run('logout')
    el('show-visits').onclick=()=>run('visits')
    el('older').onclick=()=>run('visits',{page:page+1})
    el('newer').onclick=()=>run('visits',{page:page-1})
    el('save-policy').onclick=()=>{
      const days=el('retention').value
      if(days==='0'||confirm('Delete unmarked visits older than '+days+' days now and on future cleanup? This cannot be undone.')) run('retention',{days})
    }
    await run('list')
  }
  if(box && window.top === window && (new URLSearchParams(location.search).get('manage')==='1'||location.hash==='#manage')) {
    adminPage()
    return
  }
  start()
})()
