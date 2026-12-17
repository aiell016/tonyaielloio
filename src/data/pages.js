const projects = require('./projects.json')
const profile = require('./profile')
const fs = require('node:fs')
const path = require('node:path')

// Keep the approved, inset screenshot for Facebook shares and for local builds.
const portfolioCard = { file: 'portfolio-share-7b94180f37d0.jpg', alt: 'Anthony Aiello’s portfolio homepage showing his introduction and selected projects.', width: 1200, height: 630 }
// CI captures the current rendered homepage and names it by content hash.
const homePreview = fs.readdirSync(path.join(__dirname, '../../public/media')).find(file => /^portfolio-home-social-[a-f0-9]{12}\.jpg$/.test(file))

// The editorial sequence in projects.json runs from recent projects to early work.
const projectIndex = projects

const siteUrl = 'https://tony.aiello.io'
const navigation = [
  ['/', 'Home'], ['/projects/', 'Projects'], ['/skills/', 'Skills'],
  ['/about/', 'About'], ['/consulting/', 'Consulting'], [profile.contactUrl, profile.contactLabel]
]
const categories = [
  { path: '/projects/', label: 'All projects' },
  { path: '/projects/category/websites/', label: 'Web', heading: 'Web',
    description: 'Explore Anthony Aiello’s web development, e-commerce, community websites, and web publishing projects.' },
  { path: '/projects/category/applications/', label: 'Applications', heading: 'Applications',
    description: 'Practice with Quiz flashcards, find hospitals with CareFinder, watch videos with AMediaPlayer, track resident checklists with OA, or plan courses with On the Radar.' }
]
const pages = [
  { path: '/contact/', template: 'contact', title: 'Contact Anthony Aiello | Technology & Training',
    description: 'Send Anthony Aiello a message about AI, software development, cybersecurity or technical training. Your first consulting conversation is free.' },
  { path: '/', template: 'home', title: 'Anthony Aiello | Linux, Cloud, AI & Technical Training',
    description: 'Computer science lecturer and technology professional with hands-on experience in Linux systems administration, cloud computing, AI, cybersecurity, and training.',
    image: homePreview ? { ...portfolioCard, file: homePreview } : portfolioCard },
  { path: '/consulting/', template: 'consulting', title: 'Technology Consulting & Technical Training | Anthony Aiello',
    description: 'Explore technical training and technology consulting in Linux, cloud computing, cybersecurity, applied AI, software development, and automation.' },
  { path: '/consulting/workshops/', template: 'workshops', title: 'Summer 2027 Corporate Workshops & Rates | Aiello IO',
    description: 'Compare summer 2027 corporate workshop rates, group sizes and formats for AI, automation, Linux, cloud computing and cybersecurity training.' },
  { path: '/biography/', template: 'biography', noindex: true, title: 'Anthony M. Aiello (DJ Tonya) | Computer Science & Milwaukee Music',
    description: 'Meet Anthony “Tony” Aiello, UW–Parkside computer science lecturer and Milwaukee’s DJ Tonya. Explore his AI research, software projects, and years at La Cage.',
    image: { file: 'la-cage-pride.webp', alt: 'A still from the La Cage Pride film that accompanies Anthony Aiello’s biography.' } },
  { path: '/projects/', template: 'projects', title: 'Software, Cloud & Applied AI Projects | Anthony Aiello', heading: 'Software, Research & Web Projects', projects: projectIndex,
    description: 'Explore real-world software projects by Anthony Aiello, from applied AI research and cloud-hosted applications to Linux-backed systems and websites.' },
  { path: '/about/', template: 'about', title: 'About Anthony Aiello | Computer Science & Technology',
    description: 'Anthony Aiello teaches computer science at UW–Parkside and brings experience in Linux, cloud computing, software development, cybersecurity, and applied AI.' },
  { path: '/skills/', template: 'skills', title: 'Linux, Cloud, AI & Cybersecurity Skills | Anthony Aiello',
    description: 'Explore Anthony Aiello’s technical training and practical skills in Linux, Bash, cloud computing, applied AI, cybersecurity, software development, and databases.',
    papers: [
      { year: '2025', venue: 'IEEE SoutheastCon', url: 'https://doi.org/10.1109/SoutheastCon56624.2025.10971472',
        title: 'Student Preferences in Interacting with AI-Enhanced Learning Assistants (AIELA): A Comparative Study' },
      { year: '2024', venue: 'IEEE Frontiers in Education', url: 'https://doi.org/10.1109/FIE61694.2024.10893294',
        title: 'Enhancing CS Education with LAs Using AI-Empowered AIELA Program' }
    ] }
]
for (const category of categories.slice(1)) {
  const collection = projectIndex.filter(project => project.group === category.label)
  pages.push({ ...category, template: 'projects', title: category.heading + ' | Tony Aiello',
    projects: collection, image: collection[0]?.images[0] })
}
for (const project of projects) {
  pages.push({ path: '/projects/' + project.slug + '/', template: 'project', project,
    title: (project.searchTitle || project.title) + ' | Tony Aiello',
    description: project.searchDescription, image: project.images[0] })
}
for (const page of pages.filter(page => page.template === 'projects')) {
  page.projects = page.projects.flatMap(project => {
      if (project.slug !== 'ccsc-midwest') return [project];
      return project.images.map(image => ({
        ...project,
        title: 'CCSC Midwest ' + image.site,
        intro: 'Program, registration, and conference information for the ' + image.site + ' Midwest computing conference.',
        images: [image],
        links: [project.links.find(link => link.id === image.site)]
      }));
    });
}
const notFound = {
  path: '/404.html', template: 'not-found', title: 'Page Not Found | Tony Aiello',
  description: 'Find a project or return to Anthony Aiello’s portfolio.'
}
module.exports = { siteUrl, portfolioCard, pages, notFound, categories, navigation }
