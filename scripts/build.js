const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const ejs = require('ejs')
const { parse, serialize } = require('parse5')
const { pages, portfolioCard, notFound, categories, navigation, siteUrl, workshopTopics } = require('../src/data/pages')
const projects = require('../src/data/projects.json')
const profile = require('../src/data/profile')

const root = path.resolve(__dirname, '..')
const dist = path.join(root, 'dist')
const layoutFile = path.join(root, 'src/templates/layout.html')
const render = ejs.compile(fs.readFileSync(layoutFile, 'utf8'), { filename: layoutFile })
const defaultImage = { file: 'lakefront-sunrise.webp', alt: 'Sunrise reflecting off Lake Michigan below a bank of clouds.' }
const person = {
  '@type': 'Person', '@id': siteUrl + '/about/#anthony-aiello', name: 'Anthony M. Aiello',
  alternateName: [profile.name, 'Tony Aiello'], url: siteUrl + '/about/',
  sameAs: [profile.linkedInUrl, profile.facultyUrl],
  jobTitle: 'Computer Science Lecturer',
  description: 'Computer science lecturer, technology professional and technical educator with practical software development, Linux, cloud computing, cybersecurity and applied AI experience.',
  knowsAbout: ['Linux systems administration', 'Bash scripting', 'Cloud computing', 'Applied artificial intelligence', 'Cybersecurity', 'Secure software development', 'Database systems', 'Technical training'],
  worksFor: { '@type': 'CollegeOrUniversity', name: 'University of Wisconsin–Parkside', url: 'https://www.uwp.edu/' },
  alumniOf: [
    { '@type': 'HighSchool', name: 'William Horlick High School', url: 'https://www.rusd.org/o/hhs',
      address: { '@type': 'PostalAddress', addressLocality: 'Racine', addressRegion: 'WI' } },
    { '@type': 'CollegeOrUniversity', name: 'University of Wisconsin–Parkside' }
  ]
}
const website = { '@type': 'WebSite', '@id': siteUrl + '/#website', url: siteUrl + '/', name: 'Tony Aiello’s Portfolio', author: { '@id': person['@id'] } }

// Set link behavior in static HTML, including the standalone form and its noscript links.
function withLinkTargets(html) {
  const options = { scriptingEnabled: false }
  const document = parse(html, options)
  function visit(node) {
    if (node.tagName === 'a') {
      const attrs = new Map(node.attrs.map(({ name, value }) => [name, value]))
      if (attrs.has('href')) {
        const url = new URL(attrs.get('href'), siteUrl)
        if (url.origin === siteUrl) {
          attrs.delete('target')
        } else if (url.protocol === 'https:' || url.protocol === 'http:') {
          const rel = new Set((attrs.get('rel') || '').split(/\s+/).filter(Boolean))
          rel.add('noopener')
          rel.add('noreferrer')
          attrs.set('rel', [...rel].join(' '))
          attrs.set('target', '_blank')
          if (!attrs.has('title')) attrs.set('title', 'Opens in a new tab')
        }
        node.attrs = Array.from(attrs, ([name, value]) => ({ name, value }))
      }
    }
    for (const child of node.childNodes || []) visit(child)
  }
  visit(document)
  return serialize(document, options)
}

function websiteFor(project, image) {
  const site = image && image.site
    ? project.links.find(link => link.id === image.site)
    : project.links[0]
  if (!site || (project.links.length > 1 && image && !image.site)) {
    throw new Error('Missing website for ' + project.slug + (image ? ' / ' + image.file : ''))
  }
  return site
}

function projectBreadcrumbs(page) {
  if (page.template !== 'projects' && !page.project) return []
  const trail = [{ name: 'Home', path: '/' }, { name: 'Projects', path: '/projects/' }]
  if (page.path === '/projects/') return trail
  const category = page.project ? categories.find(category => category.label === page.project.group) : page
  trail.push({ name: category.label, path: category.path })
  if (page.project) trail.push({ name: page.project.title, path: page.path })
  return trail
}

function metadata(page, canonical, breadcrumbs) {
  if (!canonical) return null
  const item = { '@type': 'WebPage', '@id': canonical + '#webpage', url: canonical,
    name: page.title, description: page.description, inLanguage: 'en-US', isPartOf: { '@id': website['@id'] } }
  const graph = [item, website, person]
  if (page.image) item.primaryImageOfPage = { '@type': 'ImageObject', url: siteUrl + '/media/' + page.image.file, caption: page.image.alt }
  if (page.template === 'home' || page.template === 'skills') item.about = { '@id': person['@id'] }
  if (page.template === 'biography' || page.template === 'about') {
    item['@type'] = 'ProfilePage'
    item.mainEntity = { '@id': person['@id'] }
  }
  if (page.papers) {
    item.citation = page.papers.map(paper => ({ '@type': 'ScholarlyArticle', name: paper.title, url: paper.url }))
  }
  if (page.template === 'projects') {
    item['@type'] = 'CollectionPage'
    item.mainEntity = { '@type': 'ItemList', numberOfItems: page.projects.length,
      itemListElement: page.projects.map((project, index) => ({
        '@type': 'ListItem', position: index + 1, name: project.title, url: siteUrl + '/projects/' + project.slug + '/'
      })) }
  }
  if (page.project) {
    const project = page.project
    item.mainEntity = { '@type': 'Article', '@id': canonical + '#case-study', headline: project.title,
      description: project.intro, author: { '@id': person['@id'] }, mainEntityOfPage: { '@id': item['@id'] },
      image: project.images.map(image => siteUrl + '/media/' + image.file) }
  }
  if (breadcrumbs.length) {
    item.breadcrumb = { '@id': canonical + '#breadcrumb' }
    graph.push({ '@type': 'BreadcrumbList', '@id': item.breadcrumb['@id'],
      itemListElement: breadcrumbs.map((entry, index) => ({
        '@type': 'ListItem', position: index + 1, name: entry.name, item: siteUrl + entry.path
      })) })
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')
}

fs.rmSync(dist, { recursive: true, force: true })
fs.cpSync(path.join(root, 'public'), dist, { recursive: true })
const css = fs.readFileSync(path.join(dist, 'portfolio.css'))
const script = fs.readFileSync(path.join(dist, 'site.js'))
const portfolioScript = '/site-' + createHash('sha256').update(script).digest('hex').slice(0, 16) + '.js'
fs.writeFileSync(path.join(dist, portfolioScript.slice(1)), script)
const cssHash = createHash('sha256').update(css).digest('hex').slice(0, 16)
const portfolioStylesheet = '/portfolio-' + cssHash + '.css'
fs.writeFileSync(path.join(dist, portfolioStylesheet.slice(1)), css)
const fontDir = path.join(dist, 'fonts')
fs.mkdirSync(fontDir, { recursive: true })
const fonts = {
  '@fontsource-variable/dm-sans': ['dm-sans-latin-wght-normal.woff2']
}
for (const [packageName, files] of Object.entries(fonts)) {
  const dir = path.dirname(require.resolve(packageName + '/package.json'))
  for (const file of files) fs.copyFileSync(path.join(dir, 'files', file), path.join(fontDir, file))
}
for (const page of [...pages, notFound]) {
  const canonical = page === notFound ? null : siteUrl + page.path
  const breadcrumbs = projectBreadcrumbs(page)
  const renderPage = current => withLinkTargets(render({
    page: current, canonical, breadcrumbs, categories, navigation, siteUrl, projects, profile,
    websiteFor, portfolioScript, portfolioStylesheet, shareImage: current.image || defaultImage,
    structuredData: metadata(current, canonical, breadcrumbs)
  }))
  const html = renderPage(page)
  const output = path.join(dist, page === notFound ? '404.html' : page.path.slice(1) + 'index.html')
  fs.mkdirSync(path.dirname(output), { recursive: true })
  fs.writeFileSync(output, html)
  if (page.path === '/') {
    // A separate Open Graph URL gives new shares a fresh preview. The rendered
    // homepage and its search canonical stay the same at both addresses.
    const share = { ...page, noindex: true, socialUrl: siteUrl + '/portfolio/', image: portfolioCard }
    const folder = path.join(dist, 'portfolio')
    fs.mkdirSync(folder, { recursive: true })
    fs.writeFileSync(path.join(folder, 'index.html'), renderPage(share))
  }
}
// The inquiry iframe and top-level calendar share a host and one private reservation store.
// Keep this utility document out of portfolio navigation, analytics and the sitemap.
const requestTemplate = path.join(root, 'src/templates/workshop-request.html')
const requestHtml = ejs.render(fs.readFileSync(requestTemplate, 'utf8'),
  { page: { topics: workshopTopics }, portfolioStylesheet }, { filename: requestTemplate })
fs.writeFileSync(path.join(dist, 'workshop-request/index.html'), withLinkTargets(requestHtml))

const modified = { '/contact/': '2026-12-17' }
const urls = pages.filter(page => !page.noindex).map(page => {
  const images = (page.project?.images || []).map(image =>
    '    <image:image><image:loc>' + siteUrl + '/media/' + encodeURIComponent(image.file) + '</image:loc></image:image>')
  return ['  <url>', '    <loc>' + siteUrl + page.path + '</loc>', ...(modified[page.path] ? ['    <lastmod>' + modified[page.path] + '</lastmod>'] : []), ...images, '  </url>'].join('\n')
}).join('\n')
fs.writeFileSync(path.join(dist, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + urls + '\n</urlset>\n')
fs.writeFileSync(path.join(dist, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: ' + siteUrl + '/sitemap.xml\n')
process.stdout.write('Built ' + pages.length + ' static pages, the error page and the sitemap.\n')
