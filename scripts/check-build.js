const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { parse } = require('parse5')
const { pages, portfolioCard, notFound, siteUrl, categories, workshopTopics } = require('../src/data/pages')
const profile = require('../src/data/profile')
const projects = require('../src/data/projects.json')
const dist = path.resolve(__dirname, '../dist')
const documents = new Map()
const titles = new Set()
const descriptions = new Set()

function elements(node) {
  return [node, ...(node.childNodes || []).flatMap(elements)]
}
function attr(node, name) {
  return node.attrs?.find(item => item.name === name)?.value
}
function content(node) {
  if (node.nodeName === '#text') return node.value
  return (node.childNodes || []).map(content).join('').trim()
}
function checkTechnologies(nodes, project) {
  const disclosures = nodes.filter(node => node.tagName === 'details' && attr(node, 'class') === 'project-tech')
  assert.equal(disclosures.length, 1, 'Expected one Technologies dropdown for ' + project.title)
  const [details] = disclosures
  assert.equal(attr(details, 'open'), undefined, 'Technologies must start collapsed for ' + project.title)
  const summary = details.childNodes.find(node => node.tagName === 'summary')
  assert.equal(content(summary), 'Technologies')
  assert.equal(attr(summary, 'aria-label'), 'Technologies for ' + project.title)
  const description = details.childNodes.find(node => attr(node, 'class') === 'card-technology')
  assert.equal(content(description), project.technology, 'Wrong technologies for ' + project.title)
}
function checkLinkTargets(links, route) {
  for (const link of links) {
    const url = new URL(attr(link, 'href'), siteUrl + route)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') continue
    const external = url.origin !== siteUrl
    const where = route + ' → ' + url.href
    assert.equal(attr(link, 'target'), external ? '_blank' : undefined, 'Wrong link target on ' + where)
    if (external) {
      const rel = (attr(link, 'rel') || '').split(/\s+/)
      assert(rel.includes('noopener') && rel.includes('noreferrer'), 'Missing link protection on ' + where)
    }
  }
}
function fileFor(urlPath) {
  return path.join(dist, urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath)
}
for (const route of ['/', '/portfolio/']) {
  const html = fs.readFileSync(fileFor(route), 'utf8')
  const nodes = elements(parse(html))
  const meta = key => nodes.filter(n => n.tagName === 'meta' &&
    (attr(n, 'property') || attr(n, 'name')) === key).map(n => attr(n, 'content'))
  const image = siteUrl + '/media/' + (route === '/' ? pages.find(p => p.path === '/').image : portfolioCard).file
  assert.deepEqual(meta('og:url'), [siteUrl + route])
  assert.deepEqual(meta('og:image'), [image])
  assert.deepEqual(meta('og:image:secure_url'), [image])
  assert.deepEqual(meta('twitter:image'), [image])
  assert.deepEqual(meta('og:image:type'), ['image/jpeg'])
  assert.deepEqual(meta('og:image:width'), ['1200'])
  assert.deepEqual(meta('og:image:height'), ['630'])
  assert.match(image, /\/media\/portfolio-(home-social|share)-[a-f0-9]{12}\.jpg$/)
  assert(fs.existsSync(fileFor(new URL(image).pathname)))
  assert.equal(attr(nodes.find(n => attr(n, 'rel') === 'canonical'), 'href'), siteUrl + '/')
  if (route === '/portfolio/') {
    assert.deepEqual(meta('robots'), ['noindex, follow'])
    assert.equal(html.split('</head>')[1], fs.readFileSync(fileFor('/'), 'utf8').split('</head>')[1])
  }
}

function enclosingLink(node) {
  for (let parent = node.parentNode; parent; parent = parent.parentNode) {
    if (parent.tagName === 'a') return parent
  }
}

for (const page of [...pages, notFound]) {
  const source = fs.readFileSync(fileFor(page.path), 'utf8')
  const errors = []
  const nodes = elements(parse(source, { onParseError: error => errors.push(error.code) }))
  assert.deepEqual(errors, [], 'Invalid HTML on ' + page.path)
  const all = tag => nodes.filter(node => node.tagName === tag)
  const scripts = all('script')
  const analyticsTags = scripts.filter(node => attr(node, 'src')?.startsWith('https://www.googletagmanager.com/gtag/js'))
  assert.equal(analyticsTags.length, 1, 'Expected one Google tag on ' + page.path)
  assert.equal(new URL(attr(analyticsTags[0], 'src')).searchParams.get('id'), 'G-CLH0V84SHG')
  assert.equal(scripts.filter(node => content(node).includes("gtag('config', 'G-CLH0V84SHG')")).length, 1)
  const ids = nodes.map(node => attr(node, 'id')).filter(Boolean)
  assert.equal(new Set(ids).size, ids.length, 'Duplicate IDs on ' + page.path)
  const links = all('a')
  checkLinkTargets(links, page.path)
  const hrefs = links.map(link => attr(link, 'href'))
  for (const card of all('article').filter(node => attr(node, 'class')?.split(' ').includes('work-card'))) {
    const contents = elements(card)
    const titleLink = contents.find(node => node.tagName === 'a' && attr(node.parentNode, 'class') === 'card-title')
    if (!titleLink) continue // The confidential-work notice has no named project.
    // The three conference cards share a case study but describe different sites.
    const collection = page.template === 'projects' ? page.projects : projects
    const project = collection.find(item => attr(titleLink, 'href') === '/projects/' + item.slug + '/' &&
      (page.template !== 'projects' || item.title === content(titleLink)))
    assert(project?.technology?.trim(), 'Missing project technologies for ' + attr(titleLink, 'href'))
    checkTechnologies(contents, project)
  }
  const main = all('main')[0]
  assert(main && content(main).length > 40, 'Missing static content on ' + page.path)
  assert.equal(all('h1').length, 1, 'Expected one primary heading on ' + page.path)
  assert.equal(content(all('title')[0]), page.title)
  assert(!titles.has(page.title) && !descriptions.has(page.description), 'Duplicate metadata on ' + page.path)
  titles.add(page.title)
  descriptions.add(page.description)
  assert(all('meta').some(tag => attr(tag, 'name') === 'description' && attr(tag, 'content') === page.description))
  for (const [name, expected] of [['og:title', page.title], ['og:description', page.description]]) {
    assert(all('meta').some(tag => attr(tag, 'property') === name && attr(tag, 'content') === expected), 'Missing social metadata on ' + page.path)
  }
  for (const [name, expected] of [['twitter:title', page.title], ['twitter:description', page.description]]) {
    assert(all('meta').some(tag => attr(tag, 'name') === name && attr(tag, 'content') === expected), 'Missing social metadata on ' + page.path)
  }
  const mainNav = all('nav').find(node => attr(node, 'id') === 'main-navigation')
  assert(!ids.includes('consulting-submenu') && !content(mainNav).includes('Consulting'), 'Consulting must stay off the portfolio menu on ' + page.path)
  const menuLinks = elements(mainNav).filter(node => node.tagName === 'a')
  for (const [label, route] of [
    ['Home', '/'], ['Projects', '/projects/'], ['Skills', '/skills/'], ['About', '/about/'],
    ['Workshops', 'https://aiello.io/'], ['Biography', '/biography/'], [profile.contactLabel, profile.contactUrl]
  ]) {
    const link = menuLinks.find(node => content(node) === label)
    assert(link, 'Missing ' + label + ' menu link on ' + page.path)
    assert.equal(attr(link, 'href'), route)
    assert.equal(attr(link, 'aria-current'), route === page.path ? 'page' : route !== '/' && page.path.startsWith(route) ? 'location' : undefined)
  }
  const workshops = menuLinks.findIndex(link => content(link) === 'Workshops')
  assert.deepEqual(menuLinks.slice(workshops, workshops + 3).map(content),
    ['Workshops', 'Biography', profile.contactLabel], 'Incorrect Biography placement on ' + page.path)
  assert.equal(menuLinks.filter(link => attr(link, 'href') === '/biography/').length, 1, 'Expected one Biography menu link on ' + page.path)
  const footer = all('footer')[0]
  const year = new Date().getUTCFullYear()
  assert(footer && content(footer).includes('© ' + year + ' Aiello.io'), 'Missing copyright credit on ' + page.path)
  const footerNodes = elements(footer)
  assert(footerNodes.some(node => attr(node, 'id') === 'copyright-year' && content(node) === String(year)))
  assert(footerNodes.some(node => node.tagName === 'a' && attr(node, 'href') === 'https://aiello.io/' && content(node) === 'Aiello.io'))
  assert(footerNodes.some(node => node.tagName === 'a' && attr(node, 'href') === profile.contactUrl), 'Missing footer contact link on ' + page.path)
  assert(!hrefs.some(href => /^mailto:/i.test(href)), 'Email link on ' + page.path)
  const contactLinks = links.filter(link => content(link) === "Let\x27s Talk" && attr(link, 'href') === profile.contactUrl)
  const expectedContactLinks = page.template === 'about' ? 3 : 2
  assert.equal(contactLinks.length, expectedContactLinks, 'Missing contact link on ' + page.path)
  for (const link of contactLinks) {
    assert.equal(content(link), "Let's Talk", 'Incorrect contact label on ' + page.path)
    assert.equal(attr(link, 'target'), undefined, 'Contact links should stay in the same tab')
  }
  const canonical = all('link').find(tag => attr(tag, 'rel') === 'canonical')
  const shareImage = all('meta').find(tag => attr(tag, 'property') === 'og:image')
  assert(fs.existsSync(fileFor(new URL(attr(shareImage, 'content')).pathname)))
  if (page === notFound) {
    assert(!canonical && all('meta').some(tag => attr(tag, 'name') === 'robots' && attr(tag, 'content') === 'noindex'))
  } else {
    assert.equal(attr(canonical, 'href'), siteUrl + page.path)
    assert.equal(all('meta').some(tag => attr(tag, 'name') === 'robots' && /noindex/i.test(attr(tag, 'content'))), !!page.noindex)
    const schema = JSON.parse(content(all('script').find(tag => attr(tag, 'type') === 'application/ld+json')))
    const pageNode = schema['@graph'].find(item => item['@id'] === siteUrl + page.path + '#webpage')
    assert.equal(pageNode.url, siteUrl + page.path)
    assert.equal(pageNode.description, page.description)
    assert.equal(pageNode.inLanguage, 'en-US')
    if (page.template === 'home') {
      const subject = schema['@graph'].find(item => item['@id'] === pageNode.about['@id'])
      assert.equal(subject['@type'], 'Person')
      for (const skill of ['Linux systems administration', 'Cloud computing', 'Applied artificial intelligence', 'Cybersecurity', 'Technical training']) assert(subject.knowsAbout.includes(skill))
    }
    if (page.path === '/biography/') {
      assert.equal(pageNode['@type'], 'ProfilePage')
      const subject = schema['@graph'].find(item => item['@id'] === pageNode.mainEntity['@id'])
      assert.equal(subject['@type'], 'Person')
      assert.equal(subject.url, siteUrl + '/about/')
      for (const url of subject.sameAs) assert(hrefs.includes(url), 'Missing public profile link ' + url)
    }
    if (page.project || page.template === 'projects') {
      const trail = schema['@graph'].find(item => item['@id'] === pageNode.breadcrumb['@id']).itemListElement
      const nav = all('nav').find(node => attr(node, 'aria-label') === 'Breadcrumb')
      const visibleTrail = elements(nav).filter(node => node.tagName === 'a' || attr(node, 'aria-current') === 'page')
      assert.deepEqual(trail.map(entry => entry.name), visibleTrail.map(content))
      assert.deepEqual(trail.map(entry => entry.item), visibleTrail.map(node => siteUrl + (attr(node, 'href') || page.path)))
    }
    if (page.project) {
      assert.equal(pageNode.mainEntity.headline, content(all('h1')[0]))
      assert.deepEqual(pageNode.mainEntity.image, all('img').map(node => siteUrl + attr(node, 'src')))
    }
    if (page.template === 'projects') {
      const caseStudies = links.filter(link => attr(link.parentNode, 'class') === 'card-title')
      assert.deepEqual(pageNode.mainEntity.itemListElement.map(entry => entry.url), caseStudies.map(link => siteUrl + attr(link, 'href')))
    }
    if (page.papers) {
      const citedLinks = links.filter(link => link.parentNode.tagName === 'cite')
      assert.deepEqual(pageNode.citation.map(paper => [paper.name, paper.url]), citedLinks.map(link => [content(link), attr(link, 'href')]))
    }
  }
  for (const img of all('img')) {
    assert(attr(img, 'alt') && +attr(img, 'width') > 0 && +attr(img, 'height') > 0, 'Missing image metadata on ' + page.path)
  }
  for (const node of nodes) {
    const local = node.tagName === 'link' ? attr(node, 'href') : attr(node, 'src')
    if (local?.startsWith('/')) assert(fs.existsSync(fileFor(local.split(/[?#]/)[0])), 'Missing file ' + local)
    if (node.tagName === 'a') assert(!enclosingLink(node), 'Nested anchors on ' + page.path)
  }
  documents.set(page.path, { nodes, ids: new Set(ids), links, hrefs, main })
}

for (const route of ['/portfolio/', '/workshop-request/']) {
  const html = fs.readFileSync(fileFor(route), 'utf8')
  const nodes = elements(parse(html, { scriptingEnabled: false }))
  checkLinkTargets(nodes.filter(node => node.tagName === 'a'), route)
}

// Check links against the HTML that an ordinary crawler or a browser without JavaScript receives.
for (const [route, doc] of documents) {
  for (const href of doc.hrefs) {
    assert(href, 'Empty link on ' + route)
    const url = new URL(href, siteUrl + route)
    if (url.origin !== siteUrl) continue
    assert(fs.existsSync(fileFor(url.pathname)), 'Broken link from ' + route + ' to ' + href)
    if (url.hash) assert(documents.get(url.pathname)?.ids.has(decodeURIComponent(url.hash.slice(1))), 'Broken fragment from ' + route + ' to ' + href)
  }
}
const sitemap = fs.readFileSync(fileFor('/sitemap.xml'), 'utf8')
const listed = Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g), match => match[1])
assert.deepEqual(listed.sort(), pages.filter(page => !page.noindex).map(page => siteUrl + page.path).sort())
for (const project of projects) {
  const entry = sitemap.split('</url>').find(xml => xml.includes('<loc>' + siteUrl + '/projects/' + project.slug + '/</loc>'))
  const images = Array.from(entry.matchAll(/<image:loc>(.*?)<\/image:loc>/g), match => match[1])
  assert.deepEqual(images, project.images.map(image => siteUrl + '/media/' + encodeURIComponent(image.file)))
}
assert(fs.readFileSync(fileFor('/robots.txt'), 'utf8').includes('Sitemap: ' + siteUrl + '/sitemap.xml'))

function checkScreenshot(doc, project, image) {
  const img = doc.nodes.find(node => node.tagName === 'img' && attr(node, 'src') === '/media/' + image.file)
  assert(img, 'Missing screenshot ' + image.file)
  const site = image.site ? project.links.find(link => link.id === image.site) : project.links[0]
  const anchor = enclosingLink(img)
  assert(site && anchor, 'Screenshot has no website ' + image.file)
  assert.equal(attr(anchor, 'href'), site.url, 'Wrong screenshot destination for ' + image.file)
}

const projectIndex = documents.get('/projects/')
for (const project of projects) {
  const url = '/projects/' + project.slug + '/'
  const detail = documents.get(url)
  checkTechnologies(detail.nodes, project)
  assert(projectIndex.hrefs.includes(url), 'Unlinked case study ' + url)
  assert(project.links.length, 'Project has no destination ' + project.slug)
  for (const link of project.links) {
    assert(link.label && new URL(link.url, siteUrl).protocol === 'https:' && detail.hrefs.includes(link.url))
  }
  for (const image of project.images) {
    checkScreenshot(detail, project, image)
    assert(detail.hrefs.includes('/media/' + image.file), 'Missing full-size image link for ' + image.file)
  }
  const category = categories.find(item => item.label === project.group)
  for (const route of ['/projects/', category.path]) {
    const archive = documents.get(route)
    assert(archive.hrefs.includes(url) && archive.hrefs.includes(project.links[0].url))
    if (project.images.length) checkScreenshot(archive, project, project.images[0])
  }
  for (const other of categories.slice(1).filter(item => item !== category)) {
    assert(!documents.get(other.path).hrefs.includes(url), 'Incorrect category for ' + project.slug)
  }
}
const film = documents.get('/biography/').nodes.find(node => node.tagName === 'video')
assert(film, 'The biography must render its background video in HTML')
for (const name of ['autoplay', 'muted', 'loop', 'playsinline']) assert.equal(attr(film, name), '')
const filmSources = film.childNodes.filter(node => node.tagName === 'source')
assert.deepEqual(filmSources.map(node => attr(node, 'src')), ['/media/la-cage-pride.mp4', '/media/la-cage-pride.webm'])

const personalHome = documents.get('/')
assert(personalHome.ids.has('welcome-title'), 'Home must include the personal welcome')
assert.deepEqual(personalHome.links.filter(link => attr(link.parentNode, 'class') === 'card-title').map(link => attr(link, 'href')), ['still-matter-games', 'open-arms', 'mission-got-your-six'].map(slug => '/projects/' + slug + '/'))
assert(!personalHome.nodes.some(node => node.tagName === 'img' && attr(node, 'src') === '/media/tony-welcome.webp'), 'Home must not include the portrait')
for (const route of ['/projects/', '/biography/']) {
  assert(documents.get(route).hrefs.includes('https://aiello.io/consulting/#featured'), 'Selected work link missing on ' + route)
}
assert(!fs.existsSync(path.join(dist, 'consulting')), 'Consulting pages must only build on aiello.io')
assert(!sitemap.includes(siteUrl + '/consulting/'), 'Remove Consulting from the portfolio sitemap')
for (const route of ['/teaching/', '/research/']) {
  assert(!fs.existsSync(fileFor(route)), 'Retired page still builds: ' + route)
}
// Check the two Apache redirects in order, including old explicit index.html URLs.
// A redirect with no query or fragment in its target retains the visitor's original ones.
const rules = fs.readFileSync(fileFor('/.htaccess'), 'utf8').split('\n').filter(line => /^Rewrite(Cond|Rule) /.test(line))
const queryCondition = rules[0].match(/^RewriteCond %\{QUERY_STRING\} (\S+)$/)
assert(queryCondition, 'Calendar management condition must precede the public redirect')
const manage = new RegExp(queryCondition[1])
assert(manage.test('manage=1') && manage.test('ref=mail&manage=1&src=link'))
for (const query of ['', 'topic=generative-ai', 'manage=10', 'xmanage=1']) assert(!manage.test(query))
const redirects = rules.slice(1, 3).map(line => {
  const parts = line.match(/^RewriteRule (\S+) (https:\/\/[^?#\s]+) \[R=301,L,NC\]$/)
  assert(parts, 'Expected a permanent redirect preserving the query string and fragment')
  return [new RegExp(parts[1], 'i'), parts[2]]
})
const [[adminPath, adminTarget], [publicPath, publicTarget]] = redirects
for (const suffix of ['', '/', '/index.html']) {
  const workshopsPath = 'consulting/workshops' + suffix
  assert.equal(workshopsPath.replace(adminPath, adminTarget), siteUrl + '/workshop-request/')
  for (const route of ['consulting', 'consulting/workshops', ...workshopTopics.map(topic => 'consulting/workshops/' + topic.slug)]) {
    assert.equal((route + suffix).replace(publicPath, publicTarget), 'https://aiello.io/' + route + '/')
  }
}
for (const path of ['contact/', 'workshop-request/', 'workshop-inquiry.php', 'consulting-other/']) {
  assert(!adminPath.test(path) && !publicPath.test(path), 'Unexpected redirect for ' + path)
}
assert.equal(profile.contactUrl, '/contact/')
const contact = documents.get('/contact/')
const inquiry = contact.nodes.find(node => node.tagName === 'form' && attr(node, 'data-kind') === 'contact')
assert(inquiry && attr(inquiry, 'method') === 'post' && attr(inquiry, 'action') === '/workshop-inquiry.php' && attr(inquiry, 'hidden') !== undefined, 'Contact form must fail closed until configured')
assert(contact.nodes.some(node => node.tagName === 'script' && attr(node, 'src')?.split('?')[0] === '/workshop-inquiry.js'), 'Contact form script missing')
assert(fs.existsSync(fileFor('/workshop-inquiry.php')), 'Missing workshop inquiry endpoint')
process.stdout.write('Verified static pages, links, screenshots, metadata, sitemap, contact form and Consulting redirects.\n')

// Check the PHP endpoint and run its date and storage helpers in isolation, without mail or credentials.
{
  const { spawnSync, execFileSync } = require('node:child_process')
  const os = require('node:os')
  const endpoint = fileFor('/workshop-inquiry.php')
  const code = fs.readFileSync(endpoint, 'utf8')
  for (const name of [...workshopTopics.map(topic => topic.name), 'Other / not sure']) {
    assert(code.includes("'" + name + "'"), 'Unsupported workshop topic ' + name)
  }
  if (spawnSync('php',['-v']).status===0) {
    execFileSync('php',['-l',endpoint],{stdio:'inherit'})
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'workshop-check-'))
    try {
      const helpers = code.slice(code.indexOf('function field('),code.indexOf('/* The hosting administrator')) +
        code.slice(code.indexOf('function workshopAddress('),code.indexOf('function verifyChallenge('))
      const test = helpers.replace("new DateTimeImmutable('now'", "new DateTimeImmutable('2027-04-01'") + `
        $a=schedule27([]);
        assert(count(array_keys($a['days'],'Open',true))===94);
        assert($a['days']['2027-05-20']==='Reserved' && $a['days']['2027-08-23']==='Reserved');
        assert(count($a['starts'])===4 && !isset($a['starts']['Two-week intensive']));
        assert(count($a['starts']['Weekend retreat'])===14 && count($a['starts']['One-week program'])===13);
        assert(count($a['starts']['One-day workshop'])===94 && count($a['starts']['Three-day workshop'])===39);
        assert($a['starts']['One-day workshop']['2027-08-22']===['2027-08-22']);
        assert($a['starts']['Three-day workshop']['2027-06-02']===['2027-06-02','2027-06-03','2027-06-04']);
        assert(!isset($a['starts']['Three-day workshop']['2027-06-03']));
        $legacy=schedule27([['type'=>'Two-week intensive','days'=>['2027-06-02']]]);
        assert(!isset($legacy['starts']['One-day workshop']['2027-06-02']));
        foreach (['2027-05-31','2027-06-01','2027-06-02'] as $start) assert(!isset($legacy['starts']['Three-day workshop'][$start]));
        assert(!isset($legacy['starts']['One-week program']['2027-05-31']));
        $blocked=schedule27([['type'=>'block','days'=>['2027-05-21'],'from'=>'09:15','to'=>'10:00']]);
        assert($blocked['days']['2027-05-21']==='Reserved' && !isset($blocked['starts']['Weekend retreat']['2027-05-21']));
        $entry=['type'=>'block','days'=>['2027-05-21'],'from'=>'09:00','to'=>'17:00','expires'=>0];
        $colored=$entry+['color'=>blockColor('#6A4BC1')];
        assert($colored['color']==='#6a4bc1' && blockColor('')==='');
        assert(schedule27([$entry])===schedule27([$colored]));
        assert(schedule27([$colored],true)['days']['2027-05-21']==='Unavailable');
        $partial=['type'=>'block','days'=>['2027-06-07','2027-06-08'],'from'=>'10:00','to'=>'11:00','expires'=>0];
        $blocks=['full'=>$colored,'partial'=>$partial];
        $reset=['confirm'=>true,'snapshot'=>calendarBlockSnapshot($blocks)];
        assert(resetCalendarBlocks($blocks,[])===null);
        assert(resetCalendarBlocks($blocks,['snapshot'=>$reset['snapshot']])===null);
        assert(resetCalendarBlocks($blocks+['new'=>$entry],$reset)===null);
        assert(schedule27(resetCalendarBlocks($blocks,$reset))===$a);
        $clients=[
            'hold'=>['type'=>'Weekend retreat','days'=>$a['starts']['Weekend retreat']['2027-05-28'],'expires'=>time()+3600],
            'booked'=>['type'=>'One-week program','days'=>$a['starts']['One-week program']['2027-06-14'],'expires'=>0]
        ];
        $restored=resetCalendarBlocks($blocks+$clients,$reset);
        assert($restored===$clients && calendarBlockSnapshot($restored)===null);
        assert(schedule27($restored)===schedule27($clients));
        assert(schedule27($restored)['days']['2027-06-07']==='Open');
        assert(schedule27($restored)['days']['2027-05-28']==='Reserved');
        assert(schedule27($restored)['days']['2027-06-14']==='Reserved');
        $stateDir='.';
        calendarRead();
        calendarSave(['example'=>$colored]);
        fclose($calendarLock);
        assert(calendarRead()['example']===$colored);
        fclose($calendarLock);
        $_SERVER['REMOTE_ADDR']='192.0.2.1';
        visitStore('.','record');
        $log=visitStore('.','visits');
        assert($log['days']===0 && count($log['visits'])===1);
        $id=array_key_first($log['visits']);
        $kept=visitStore('.','protect',['id'=>$id]);
        assert($kept['visits'][$id]['keep']===true);
        $policy=visitStore('.','retention',['days'=>'30']);
        assert($policy['days']===30);
        $empty=visitStore('.','deleteVisit',['id'=>$id]);
        assert(count($empty['visits'])===0);
        echo "Verified workshop dates, privacy, conflicts and visit controls.\\n";
      `
      execFileSync('php',['-d','zend.assertions=1','-d','assert.exception=1','-r',test],{cwd:tmp,stdio:'inherit'})
    } finally { fs.rmSync(tmp,{force:true,recursive:true}) }
  }
}
