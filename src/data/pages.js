const projects = require('./projects.json')
const profile = require('./profile')

const lastInProjectIndex = ['on-the-radar', 'project-volga']
const firstInProjectIndex = ['still-matter-games', 'uwp-clubs-shop', 'still-matter', 'aiela']
function projectRank(project) {
  const first = firstInProjectIndex.indexOf(project.slug)
  if (first >= 0) return first - firstInProjectIndex.length
  return lastInProjectIndex.indexOf(project.slug) + 1
}
const projectIndex = [...projects].sort((a, b) => projectRank(a) - projectRank(b))

const siteUrl = 'https://tony.aiello.io'
const navigation = [
  ['/', 'Home'], ['/skills/', 'Skills'], ['/projects/', 'Projects'], ['/about/', 'About'],
  ['/biography/', 'Biography'], [profile.contactUrl, profile.contactLabel]
]
const categories = [
  { path: '/projects/', label: 'All projects' },
  { path: '/projects/category/websites/', label: 'Web', heading: 'Web',
    description: 'Browse the websites in Tony Aiello’s portfolio, including research prototypes, community projects, and music archives.' },
  { path: '/projects/category/applications/', label: 'Applications', heading: 'Applications',
    description: 'Practice with Quiz flashcards, find hospitals with CareFinder, watch videos with AMediaPlayer, track resident checklists with Open Arms, or plan courses with On the Radar.' }
]
const pages = [
  { path: '/contact/', template: 'contact', title: 'Contact Anthony Aiello | Software Consulting',
    description: 'Contact Anthony Aiello about software consulting and collaboration, or connect with him on LinkedIn.' },
  { path: '/', template: 'home', title: 'Anthony M. Aiello | Applied AI, Software Development & Cybersecurity',
    description: 'Explore Tony Aiello’s work in applied AI, full-stack development, cloud deployment, and cybersecurity, from classroom research to software for assisted living.' },
  { path: '/biography/', template: 'biography', title: 'Anthony M. Aiello (DJ Tonya) | Computer Science & Milwaukee Music',
    description: 'Meet Anthony “Tony” Aiello, UW–Parkside computer science lecturer and Milwaukee’s DJ Tonya. Explore his AI research, software projects, and years at La Cage.',
    image: { file: 'la-cage-pride.webp', alt: 'A still from the La Cage Pride film that accompanies Anthony Aiello’s biography.' } },
  { path: '/projects/', template: 'projects', title: 'Software, AI Research & Web Projects | Anthony Aiello', heading: 'Software, Research & Web Projects', projects: projectIndex,
    description: 'Explore the Artificial Intelligence Enhanced Learning Assistant (AIELA), our Vue course planner, and websites for clients and community organizations.' },
  { path: '/about/', template: 'about', title: 'About Anthony Aiello | Software, Systems & Consulting',
    description: 'Anthony M. Aiello graduated from William Horlick High School in Racine in June 1980. He studied computer science at UW–Parkside and works in software and consulting.' },
  { path: '/skills/', template: 'skills', title: 'AI Research, Technical Skills & Tools | Anthony Aiello',
    description: 'Read our IEEE studies of the Artificial Intelligence Enhanced Learning Assistant (AIELA) and explore Tony Aiello’s work with full-stack software and Linux.',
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
module.exports = { siteUrl, pages, notFound, categories, navigation }
