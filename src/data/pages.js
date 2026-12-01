const projects = require('./projects.json')
const profile = require('./profile')

const lastInProjectIndex = ['on-the-radar', 'project-volga']
const projectIndex = [...projects].sort((a, b) =>
  lastInProjectIndex.indexOf(a.slug) - lastInProjectIndex.indexOf(b.slug))

const siteUrl = 'https://tony.aiello.io'
const navigation = [
  ['/', 'Home'], ['/projects/', 'Projects'], ['/skills/', 'Skills'],
  ['/about/', 'About'], ['/biography/', 'What Have I gotten Myself Into'], [profile.contactUrl, profile.contactLabel]
]
const categories = [
  { path: '/projects/', label: 'All projects' },
  { path: '/projects/category/applications/', label: 'Applications', heading: 'Full-stack applications',
    description: 'Project Volga connects a bookstore catalog to a shopping cart. On the Radar uses a Vue dashboard to show students which degree requirements their courses cover.' },
  { path: '/projects/category/community/', label: 'Client & community', heading: 'Client and community websites',
    description: 'Client and community projects include Mission Got Your Six, CCSC Midwest conferences, a harpist’s music store, and a local shea butter storefront.' },
  { path: '/projects/category/web-design/', label: 'Web design', heading: 'Web design projects',
    description: 'An early Milwaukee DJ store, a WordPress audio blog, and hand-coded sites for Barnacle Bud’s and Save the Tigers trace Tony Aiello’s work in web design.' }
]
const pages = [
  { path: '/', template: 'home', title: 'Anthony Aiello | Software Development, Cybersecurity & AI',
    description: 'Anthony “Tony” Aiello’s portfolio covers secure software development, AI in computer science education, and community projects like Mission Got Your Six.' },
  { path: '/projects/', template: 'projects', title: 'Software & Web Design Case Studies | Anthony Aiello', heading: 'Software & web design projects', projects: projectIndex,
    description: 'See how Anthony Aiello built software and websites, from a Vue course planner to a veterans’ nonprofit site. Each case study includes original project screens.' },
  { path: '/about/', template: 'about', title: 'About Anthony Aiello | Software, Systems & Consulting',
    description: 'Anthony Aiello’s path from audio engineering to enterprise IT and software consulting includes a master’s in Computer and Information Systems at UW–Parkside.' },
  { path: '/biography/', template: 'biography', title: 'DJ Tonya at La Cage and Beyond | Anthony Aiello’s Biography',
    description: 'Trace Anthony Aiello’s years as DJ Tonya at La Cage in Milwaukee, his Billboard dance charts and PrideFest work, and his return to computer science.',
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
  path: '/404.html', template: 'not-found', title: 'Page not found | Tony Aiello',
  description: 'Find a project or return to Anthony Aiello’s portfolio.'
}
module.exports = { siteUrl, pages, notFound, categories, navigation }
