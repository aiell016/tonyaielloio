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
const workshopTopics = [
  {
    "slug": "generative-ai",
    "name": "Generative AI",
    "tip": "Turn a short project brief into two drafts, then check every claim against the source.",
    "audience": "Managers, analysts and communications teams who want consistent results from AI-generated content.",
    "intro": "How do you know whether a polished draft is accurate? Start with the same source material and see how changes in instructions affect what the model produces.",
    "lab": "Write a project update for two audiences",
    "steps": [
      "Read a fictional project brief. Mark the confirmed dates, the open questions and the decisions still waiting for approval.",
      "Ask a model for a short executive summary and a separate update for the project team. Give each one a different audience, length and purpose.",
      "Compare both drafts with the brief. Flag invented details and missing decisions, revise the instructions and repeat the check with a second brief."
    ],
    "takeaway": "A reusable prompt and a review checklist for checking facts, tone and omissions before sharing a draft."
  },
  {
    "slug": "introduction-to-ai-tools",
    "name": "Introduction to AI tools",
    "tip": "Try an AI assistant on a familiar office task and learn how to check its answers. No coding needed.",
    "audience": "Employees new to AI, including administrative staff, supervisors and customer support teams. No programming experience is needed.",
    "intro": "Practice choosing a suitable tool, deciding what information is safe to enter and asking follow-up questions when an answer is unclear.",
    "lab": "Turn meeting notes into an action list",
    "steps": [
      "Use sample meeting notes to identify a practical task. Remove sensitive details before opening an approved AI tool.",
      "Write a first request in plain language. Ask for a table of owners, actions and deadlines, with missing information marked as unknown.",
      "Check the table against the notes with a partner. Correct mistakes and turn the verified list into a follow-up email for human review."
    ],
    "takeaway": "A starter set of everyday requests and a short guide to choosing a tool and reviewing its output."
  },
  {
    "slug": "cloud-systems-engineering",
    "name": "Cloud Systems Engineering and Cloud Computing",
    "tip": "Plan a cloud application, deploy a small service and practice recovering it after a failure.",
    "audience": "Developers, systems administrators and technical leads who understand basic networking and want experience building cloud services.",
    "intro": "Work through the decisions behind a cloud deployment. Compare the cost, reliability and maintenance needs of different designs for a small application.",
    "lab": "Build and recover a team dashboard",
    "steps": [
      "Sketch how users reach the dashboard and where data is stored. Identify which components need public access and which can remain private.",
      "Deploy a sample service in a training environment. Set access permissions, add a health check and review the cost of the chosen resources.",
      "Simulate an outage, inspect the monitoring data and restore service. Record the recovery steps and remove unused resources."
    ],
    "takeaway": "An architecture diagram, a deployment checklist and a recovery procedure your team can adapt."
  },
  {
    "slug": "cybersecurity-fundamentals",
    "name": "Cybersecurity fundamentals",
    "tip": "Investigate a simulated suspicious message and practice the steps for reporting it safely.",
    "audience": "Employees and managers across departments who use shared files, handle customer information or approve account and payment changes.",
    "intro": "Practice recognizing warning signs and deciding when to pause, verify a request and involve the right person.",
    "lab": "Respond to an unexpected vendor request",
    "steps": [
      "Review a fictional email asking for a change in payment details. Identify the signals that call for a second check.",
      "Use a known contact channel to verify the request in a role-play. Decide what evidence to preserve and who should receive the report.",
      "Walk through what to do if someone already responded. Review account protections and write a short escalation guide for your department."
    ],
    "takeaway": "A reporting checklist and a draft response plan that can be aligned with your organization’s security procedures."
  },
  {
    "slug": "software-development-with-ai-tools",
    "name": "Software development with AI tools",
    "tip": "Use an AI coding assistant to build a small feature, write tests and review the proposed changes.",
    "audience": "Software developers, test engineers and technical leads who already work with code, version control and automated tests.",
    "intro": "Explore where an AI coding assistant can save time and where developers need to inspect the details. Work in a sample repository with fictional data.",
    "lab": "Add a scheduling rule to a small application",
    "steps": [
      "Define what should happen when two appointments overlap or meet at the same time boundary. Write acceptance criteria before asking for code.",
      "Use an AI assistant to propose a change. Read the diff, question assumptions and simplify anything the team cannot explain.",
      "Test adjacent bookings, conflicting times and invalid input. Review the final change with a teammate and document the evidence that it works."
    ],
    "takeaway": "A reviewed feature, a set of regression tests and a code review checklist for AI-assisted work."
  }
]
const pages = [
  { path: '/contact/', template: 'contact', title: 'Contact Anthony Aiello | Technology & Training',
    description: 'Send Anthony Aiello a message about AI, software development, cybersecurity or technical training. Your first consulting conversation is free.' },
  { path: '/', template: 'home', title: 'Anthony Aiello | Linux, Cloud, AI & Technical Training',
    description: 'Computer science lecturer and technology professional with hands-on experience in Linux systems administration, cloud computing, AI, cybersecurity, and training.',
    image: homePreview ? { ...portfolioCard, file: homePreview } : portfolioCard },
  { path: '/consulting/', template: 'consulting', title: 'Technology Consulting & Technical Training | Anthony Aiello',
    description: 'Explore technical training and technology consulting in Linux, cloud computing, cybersecurity, applied AI, software development, and automation.' },
  { path: '/consulting/workshops/', template: 'workshops', topics: workshopTopics, title: 'Summer 2027 Corporate Workshops & Rates | Aiello IO',
    description: 'Explore summer 2027 workshops on AI tools, software development, cloud computing and cybersecurity. Compare formats and request dates for your team.' },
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
for (const topic of workshopTopics) {
  pages.push({
    path: '/consulting/workshops/' + topic.slug + '/',
    template: 'workshop-topic', topic,
    title: topic.name + ' Workshop | Aiello IO',
    description: topic.tip + ' Explore a sample exercise and what your team can take away.'
  })
}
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
