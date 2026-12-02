const projects = require('./projects.json')
const profile = require('./profile')

const lastInProjectIndex = ['on-the-radar', 'project-volga']
const projectIndex = [...projects].sort((a, b) =>
  lastInProjectIndex.indexOf(a.slug) - lastInProjectIndex.indexOf(b.slug))

const siteUrl = 'https://tony.aiello.io'
const navigation = [
  ['/', 'Home'], ['/projects/', 'Projects'], ['/skills/', 'Skills'],
  ['/about/', 'About'], ['/biography/', 'Biography'], [profile.contactUrl, profile.contactLabel]
]
const categories = [
  { path: '/projects/', label: 'All projects' },
  { path: '/projects/category/websites/', label: 'Websites', heading: 'Websites',
    description: 'Browse the websites in Tony Aiello’s portfolio, including research prototypes, community projects, and music archives.' },
  { path: '/projects/category/applications/', label: 'Applications', heading: 'Applications',
    description: 'Practice with Quiz flashcards, find hospitals with CareFinder, watch videos with AMediaPlayer, track resident checklists with Open Arms, or plan courses with On the Radar.' }
]
const pages = [
  { path: '/', template: 'home', title: 'Anthony Aiello | Software Development, Cybersecurity & AI',
    description: 'Explore Tony Aiello’s work in applied AI and software development, including the AIELA research prototypes, the On the Radar planner, and Mission Got Your Six.' },
  { path: '/projects/', template: 'projects', title: 'Software, AI Research & Web Projects | Anthony Aiello', heading: 'Software, Research & Web Projects', projects: projectIndex,
    description: 'Explore AIELA, a learning assistant tested in computer science discussions, the Vue course planner I built, and websites for clients and community organizations.' },
  { path: '/about/', template: 'about', title: 'About Anthony Aiello | Software, Systems & Consulting',
    description: 'Anthony Aiello’s path from audio engineering to enterprise IT and software consulting includes a master’s in Computer and Information Systems at UW–Parkside.' },
  { path: '/biography/', template: 'biography', title: 'DJ Tonya At La Cage And Beyond | Anthony Aiello’s Biography',
    description: 'Follow Tony Aiello from early computing in Racine and Milwaukee’s DJ booths to audiovisual engineering, the UW–Parkside App Factory, and AI research.',
    image: { file: 'la-cage-pride.webp', alt: 'A still from the La Cage Pride film that accompanies Anthony Aiello’s biography.' } },
  { path: '/skills/', template: 'skills', title: 'AI Research, Technical Skills & Tools | Anthony Aiello',
    description: 'Read Anthony Aiello’s IEEE papers on the AIELA learning assistant and explore his work with full-stack software, Linux systems, and local AI tools.',
    papers: [
      { year: '2025', venue: 'IEEE SoutheastCon', url: 'https://doi.org/10.1109/SoutheastCon56624.2025.10971472',
        title: 'Student Preferences in Interacting with AI-Enhanced Learning Assistants (AIELA): A Comparative Study' },
      { year: '2024', venue: 'IEEE Frontiers in Education', url: 'https://doi.org/10.1109/FIE61694.2024.10893294',
        title: 'Enhancing CS Education with LAs Using AI-Empowered AIELA Program' }
    ] }
]
for (const category of categories.slice(1)) {
  const collection = projects.filter(project => project.group === category.label)
  pages.push({ ...category, template: 'projects', title: category.heading + ' | Tony Aiello',
    projects: collection, image: collection[0]?.images[0] })
}
for (const project of projects) {
  pages.push({ path: '/projects/' + project.slug + '/', template: 'project', project,
    title: (project.searchTitle || project.title) + ' | Tony Aiello',
    description: project.searchDescription, image: project.images[0] })
}
const notFound = {
  path: '/404.html', template: 'not-found', title: 'Page Not Found | Tony Aiello',
  description: 'Find a project or return to Anthony Aiello’s portfolio.'
}
module.exports = { siteUrl, pages, notFound, categories, navigation }
