(() => {
  const host = 'https://aiello.io'
  const params = new URLSearchParams(location.search)
  const embedded = window.top !== window
  if (!embedded && (params.get('manage') === '1' || location.hash === '#manage')) return

  const form = document.getElementById('workshop-form')
  const format = form.elements.package
  const topics = [...form.querySelectorAll('input[data-topic]')]
  function selectFormat(value) {
    if (!value || value === format.value || ![...format.options].some(option => option.value === value)) return
    format.value = value
    format.dispatchEvent(new Event('change'))
  }
  function selectTopic(value) {
    const input = topics.find(item => item.dataset.topic === value)
    if (input) input.checked = true
  }
  selectTopic(params.get('topic'))
  selectFormat(params.get('package'))
  if (!embedded) return

  document.querySelectorAll('.standalone').forEach(node => { node.hidden = true })
  document.getElementById('manage').remove()
  window.addEventListener('message', event => {
    if (event.origin !== host || event.source !== window.parent || typeof event.data?.value !== 'string') return
    if (event.data.type === 'aiello-format') selectFormat(event.data.value)
    if (event.data.type === 'aiello-topic') selectTopic(event.data.value)
  })

  // Only a readiness signal and the layout height leave this origin, never form or session data.
  const main = document.querySelector('main')
  let lastHeight = 0
  function fit() {
    const height = Math.ceil(main.getBoundingClientRect().height)
    if (height > 0 && height !== lastHeight) {
      lastHeight = height
      window.parent.postMessage({ type: 'aiello-height', height }, host)
    }
  }
  window.parent.postMessage({ type: 'aiello-ready' }, host)
  fit()
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(main)
  else window.addEventListener('resize', fit)
})()
