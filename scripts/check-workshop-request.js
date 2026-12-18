const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { parse } = require('parse5')
const { workshopTopics } = require('../src/data/pages')

const read = file => fs.readFileSync(path.join(__dirname, '../dist', file), 'utf8')
const errors = []
const tree = parse(read('workshop-request/index.html'), { onParseError: error => errors.push(error.code) })
assert.deepEqual(errors, [])
const walk = node => [node, ...(node.childNodes || []).flatMap(walk)]
const nodes = walk(tree)
const attr = (node, name) => node.attrs?.find(a => a.name === name)?.value
const id = name => nodes.find(node => attr(node, 'id') === name)
const php = read('workshop-inquiry.php')
const formats = walk(nodes.find(n => attr(n, 'name') === 'package')).filter(n => n.tagName === 'option')
  .map(n => attr(n, 'value') ?? n.childNodes[0].value).filter(Boolean)
assert.deepEqual(formats, ['One-day workshop', 'Three-day workshop', 'Weekend retreat', 'One-week program', 'Custom program', 'Not sure yet'])
for (const name of formats) assert(php.includes("'" + name + "'"))
assert.equal(attr(nodes.find(n => attr(n, 'name') === 'robots'), 'content'), 'noindex, nofollow')
assert(!read('sitemap.xml').includes('/workshop-request/'))
assert(read('workshop-request/.htaccess').includes('frame-ancestors https://aiello.io"'))
assert(php.includes('https://tony.aiello.io/workshop-request/?manage=1#manage'))
assert(read('workshop-inquiry.js').includes('window.top === window'))
assert(id('manage') && id('inquiry') && id('summer'))
const adminControls = walk(id('admin-tools'))
assert(adminControls.includes(id('reset-calendar')))
assert.equal(attr(id('reset-calendar'), 'type'), 'button')
assert.equal(attr(id('reset-calendar'), 'disabled'), '')
assert(!walk(id('workshop-form')).includes(id('reset-calendar')))
assert(adminControls.includes(id('block-colors')))
assert.equal(attr(id('custom-block-color'), 'type'), 'color')
assert.equal(attr(id('apply-block-color'), 'type'), 'button')
assert(!walk(id('workshop-form')).includes(id('block-colors')))
const swatches = adminControls.filter(n => attr(n, 'data-color') !== undefined)
assert(swatches.length > 1 && swatches.every(n => attr(n, 'aria-label') && attr(n, 'type') === 'button'))
assert.deepEqual(swatches.filter(n => attr(n, 'aria-pressed') === 'true').map(n => attr(n, 'data-color')), [''])
assert.equal(attr(id('workshop-form'), 'hidden'), '')
for (const form of nodes.filter(node => node.tagName === 'form')) {
  assert.equal(attr(form, 'method'), 'post')
  assert.equal(attr(form, 'action'), '/workshop-inquiry.php')
}
const fields = nodes.filter(n => attr(n, 'name') === 'topics')
for (const field of fields) assert(php.includes("'" + attr(field, 'value') + "'"))
assert.deepEqual(fields.filter(n => attr(n, 'data-topic')).map(n =>
  [attr(n, 'data-topic'), attr(n, 'value')]), workshopTopics.map(t => [t.slug, t.name]))

// Run the iframe message bridge without contacting the server or sending inquiries.
const origin = 'https://aiello.io'
const script = read('workshop-request/embed.js')
function load(search, embedded) {
  const events = []
  const parent = { postMessage(data, destination) {
    assert.equal(destination, origin)
    events.push(data)
  } }
  let receive, resize, removed = false, changes = 0, height = 380.3
  const window = { parent, addEventListener(name, handler) { if (name === 'message') receive = handler } }
  window.top = embedded ? parent : window
  const format = {
    value: '', options: formats.map(value => ({ value })),
    dispatchEvent(event) { assert.equal(event.type, 'change'); changes++ }
  }
  const topics = workshopTopics.map(t => ({ dataset: { topic: t.slug }, checked: false }))
  const form = { elements: { package: format }, querySelectorAll: () => topics }
  const main = { getBoundingClientRect: () => ({ height }) }
  const document = {
    getElementById: key => key === 'workshop-form' ? form : { remove() { removed = true } },
    querySelectorAll: () => [], querySelector: () => main
  }
  class ResizeObserver {
    constructor(callback) { resize = callback }
    observe(element) { assert.equal(element, main) }
  }
  window.ResizeObserver = ResizeObserver
  vm.runInNewContext(script, { location: { search }, document, window, ResizeObserver, Event, URLSearchParams })
  return { events, format, topics, removed, changes: () => changes, receive,
    resize(value) { height = value; resize() },
    post(type, value, source = parent, from = origin) { receive({ source, origin: from, data: { type, value } }) } }
}
const frame = load('?topic=generative-ai&package=Weekend+retreat&manage=1', true)
assert(frame.removed)
assert.equal(frame.format.value, 'Weekend retreat')
assert.equal(frame.topics.find(t => t.dataset.topic === 'generative-ai').checked, true)
frame.post('aiello-format', 'One-day workshop', {}, origin)
frame.post('aiello-format', 'Three-day workshop', undefined, 'https://attacker.invalid')
frame.post('aiello-format', 'Two-week intensive')
frame.post('aiello-format', 'invalid format')
frame.post('aiello-format', 'Weekend retreat')
assert.equal(frame.changes(), 1)
frame.post('aiello-format', 'Custom program')
assert.equal(frame.format.value, 'Custom program')
assert.equal(frame.changes(), 2)
for (const name of ['One-day workshop', 'Three-day workshop', 'One-week program', 'Weekend retreat']) {
  frame.post('aiello-format', name)
  assert.equal(frame.format.value, name)
}
frame.post('aiello-topic', 'cybersecurity-fundamentals')
assert(frame.topics.find(t => t.dataset.topic === 'cybersecurity-fundamentals').checked)
frame.resize(380.1)
frame.resize(2900)
assert.equal(JSON.stringify(frame.events), JSON.stringify([
  { type: 'aiello-ready' }, { type: 'aiello-height', height: 381 }, { type: 'aiello-height', height: 2900 }
]))
const direct = load('?package=One-week+program', false)
assert.equal(direct.format.value, 'One-week program')
assert.equal(direct.receive, undefined)
assert.equal(direct.events.length, 0)
const admin = load('?manage=1&package=Weekend+retreat', false)
assert(!admin.removed && !admin.receive && !admin.changes() && !admin.events.length)
console.log('Verified workshop form markup, topic mapping, allowed messages and standalone behavior.')
