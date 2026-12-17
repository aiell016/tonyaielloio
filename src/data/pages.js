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
    "tip": "Test a document assistant against a revised policy and find out when it should decline to answer.",
    "audience": "Analysts, team leads and product owners who already use a chat assistant and want to evaluate its answers. No coding required.",
    "intro": "A customer asks whether a late return qualifies for a refund. Two versions of the policy disagree. Can your assistant find the current rule, explain the exception and tell you when a supervisor needs to decide?",
    "units": [
      [
        "How language models generate answers",
        "Explore tokens, context limits and why two plausible answers can disagree. Compare generating a reply with looking up a fact."
      ],
      [
        "Prompt design and structure",
        "Set a task, give examples and specify a response format. Test how wording affects the answer when a customer leaves out key details."
      ],
      [
        "Working from approved documents",
        "Explore retrieval-augmented generation (RAG). Break a policy into searchable sections, retrieve relevant passages and trace each claim to a source."
      ],
      [
        "Evaluation and human review",
        "Rate accuracy, evidence and completeness. Decide which requests an assistant can draft, which require a person and where an agent would need explicit permission to act."
      ]
    ],
    "lab": "Can the assistant defend its answer?",
    "takeaway": "A tested set of prompts, an evaluation scorecard and a decision guide for escalating uncertain answers.",
    "formats": [
      [
        "Weekend retreat",
        "Compare an unaided response with one based on a dated policy. Mark unsupported claims and rewrite the instructions."
      ],
      [
        "One-week program",
        "Build a collection of test questions, including missing facts and conflicting documents. Score alternative prompts against the same expected answers."
      ],
      [
        "Two-week intensive",
        "Prototype a document assistant for a team process. Test a policy change, examine failures and present a recommendation on where human review belongs."
      ]
    ],
    "sources": [
      [
        "Microsoft Learn · Introduction to generative AI and agents",
        "https://learn.microsoft.com/en-us/training/modules/fundamentals-generative-ai/"
      ],
      [
        "Microsoft Learn · Retrieval-augmented generation concepts",
        "https://learn.microsoft.com/en-us/training/modules/rag-fundamentals/"
      ]
    ]
  },
  {
    "slug": "introduction-to-ai-tools",
    "name": "Introduction to AI tools",
    "tip": "Use an AI assistant to summarize a meeting, organize a spreadsheet and draft a follow-up that you can verify.",
    "audience": "People who use email, documents or spreadsheets and want a first hands-on experience with AI. Bring basic computer skills. No programming experience is needed.",
    "intro": "You have a page of meeting notes, a spreadsheet of requests and ten minutes before the next meeting. Learn which tasks an AI assistant can help with, how to ask for a useful first draft and what to check before you send it.",
    "units": [
      [
        "Choose the right tool",
        "Compare search, chat and built-in document assistants. Decide when a spreadsheet formula or a direct lookup will give a better result."
      ],
      [
        "Write an instruction that works",
        "Identify the audience, supply relevant context and show the desired output. Refine an answer without starting over."
      ],
      [
        "Work across common office tasks",
        "Turn notes into action items, group customer comments, outline a presentation and adapt a message for a different audience."
      ],
      [
        "Protect information and verify results",
        "Practice removing sensitive details. Check figures against the original spreadsheet and review wording for bias, unsupported claims and missing context."
      ]
    ],
    "lab": "From a staff meeting to a follow-up plan",
    "takeaway": "A set of reusable instructions for everyday tasks and a checklist for checking data and reviewing drafts.",
    "formats": [
      [
        "Weekend retreat",
        "Use fictional meeting notes to draft an email and an action list. Catch an invented deadline before the message goes out."
      ],
      [
        "One-week program",
        "Rotate through email, spreadsheet and presentation exercises. Compare the AI-assisted results with a manual check and record the corrections."
      ],
      [
        "Two-week intensive",
        "Choose a recurring team task, try several approved tools and measure time and accuracy. Teach the process to a colleague using your own examples."
      ]
    ],
    "sources": [
      [
        "Google · AI Essentials",
        "https://grow.google/ai-essentials/"
      ]
    ]
  },
  {
    "slug": "cloud-systems-engineering",
    "name": "Cloud Systems Engineering and Cloud Computing",
    "tip": "Design and deploy a cloud service, set access permissions, monitor its health and practice restoring it.",
    "audience": "Developers, administrators and technical leads familiar with IP networks, operating systems and basic command-line work. The lab platform is chosen with your organization.",
    "intro": "A registration site works well until several hundred employees enroll at once. Build a cloud environment that can handle the surge, restrict access to personal data and recover when a service fails.",
    "units": [
      [
        "Architecture and cost",
        "Compare virtual machines, containers and managed services. Estimate usage and choose a design that meets an availability target within a budget."
      ],
      [
        "Identity and networking",
        "Create roles with limited permissions, plan subnets and routing, and separate the public web service from the private data tier."
      ],
      [
        "Deployment and scaling",
        "Use a repeatable infrastructure template to deploy a service. Configure storage, health checks and traffic distribution, then observe how capacity changes under load."
      ],
      [
        "Operations and recovery",
        "Read metrics and logs, configure alerts, and restore a backup. Compare the recovery time and possible data loss with the business requirements."
      ]
    ],
    "lab": "Keep registration running during enrollment",
    "takeaway": "An architecture diagram and a record of design choices. Longer programs add a deployment template, cost estimate and tested recovery procedure.",
    "formats": [
      [
        "Weekend retreat",
        "Draw the network and deploy a small web service in an isolated lab. Verify which users can reach each component."
      ],
      [
        "One-week program",
        "Add a data tier, monitoring and a load balancer. Simulate a failed instance and check whether users can still register."
      ],
      [
        "Two-week intensive",
        "Rebuild the environment from a template, rehearse a restore and compare cost and performance across two configurations. Present a design and decommission the lab resources."
      ]
    ],
    "sources": [
      [
        "AWS Training and Certification · Architecting on AWS (PDF)",
        "https://d1.awsstatic.com/training-and-certification/classroom-training/architecting-on-aws.pdf"
      ],
      [
        "Microsoft Learning · Azure Administrator labs",
        "https://microsoftlearning.github.io/AZ-104-MicrosoftAzureAdministrator/"
      ]
    ]
  },
  {
    "slug": "cybersecurity-fundamentals",
    "name": "Cybersecurity fundamentals",
    "tip": "Practice verifying a suspicious request, protecting staff accounts and coordinating an incident response.",
    "audience": "Staff, supervisors and small-business teams responsible for accounts, payments or sensitive records. No security background is required.",
    "intro": "A familiar supplier asks you to change its bank details. A colleague says they already signed in through the email. Your team has to decide who verifies the request, what to report and how to keep legitimate payments moving.",
    "units": [
      [
        "Know what is at risk",
        "Map accounts, devices, important files and business processes. Assign an owner to each and identify what a loss of access would interrupt."
      ],
      [
        "Recognize common threats",
        "Compare simulated phishing, impersonation and malware warnings. Verify a request through a trusted channel and distinguish an unusual event from a confirmed incident."
      ],
      [
        "Protect accounts and data",
        "Practice choosing appropriate access levels, using a password manager and multifactor authentication, applying updates and sharing files safely."
      ],
      [
        "Respond and recover",
        "Recognize warning signs, preserve useful information, notify the right team and plan how to restore work from a verified backup."
      ]
    ],
    "lab": "Run a suspicious-payment tabletop exercise",
    "takeaway": "A reporting checklist, a map of response responsibilities and practical safeguards ranked by business impact.",
    "formats": [
      [
        "Weekend retreat",
        "Examine fictional messages, verify the supplier through a known contact and write a clear report for the security team."
      ],
      [
        "One-week program",
        "Review a sample access list, identify unnecessary permissions and rehearse the first response to a compromised account. Assign responsibilities and handoffs."
      ],
      [
        "Two-week intensive",
        "Run a cross-department exercise with a service interruption. Check recovery priorities, record lessons learned and present a prioritized plan for reducing risk."
      ]
    ],
    "sources": [
      [
        "Microsoft Learn · Cybersecurity threats and mitigations",
        "https://learn.microsoft.com/en-us/training/modules/describe-basic-cybersecurity-threats-attacks-mitigations/"
      ],
      [
        "NIST · Cybersecurity Framework 2.0 Small Business Quick-Start Guide (PDF)",
        "https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.1300.pdf"
      ]
    ]
  },
  {
    "slug": "software-development-with-ai-tools",
    "name": "Software development with AI tools",
    "tip": "Use an AI coding assistant to understand an existing project, implement a feature and test the changes before review.",
    "audience": "Developers and test engineers comfortable reading code, using version control and running a test suite. Examples can use the team’s preferred language and approved development tools.",
    "intro": "Two customers request overlapping appointments. An AI assistant suggests a fix that passes the obvious test but rejects appointments that start exactly when another ends. Learn how to spot that mistake and build evidence that a change works.",
    "units": [
      [
        "Understand the codebase",
        "Use an assistant to trace a request through an unfamiliar application. Verify its explanation against the code and document the relevant dependencies."
      ],
      [
        "Design and implement a feature",
        "Write acceptance criteria, provide only the necessary project context and compare two implementation strategies. Review the proposed changes in version control."
      ],
      [
        "Test and debug",
        "Generate unit tests, add boundary cases the assistant missed and reproduce a failure. Check that a test fails for the right reason before accepting a correction."
      ],
      [
        "Refactor and review",
        "Improve readability without changing behavior. Review dependencies, data handling and maintainability, then update documentation and prepare a pull request for a colleague."
      ]
    ],
    "lab": "Prevent double bookings without blocking valid requests",
    "takeaway": "A reviewed code change and regression tests, plus a checklist for evaluating future AI-generated suggestions.",
    "formats": [
      [
        "Weekend retreat",
        "Trace the booking logic and write tests for overlapping and adjacent appointments. Review the assistant’s proposed fix line by line."
      ],
      [
        "One-week program",
        "Implement the rule across a sample application, add regression tests and document the behavior. Exchange pull requests for peer review."
      ],
      [
        "Two-week intensive",
        "Develop a team feature from an issue through review. Integrate automated tests, evaluate a refactor and demonstrate the feature with a reproducible test run."
      ]
    ],
    "sources": [
      [
        "Microsoft Learn · AI-assisted development",
        "https://learn.microsoft.com/en-us/training/paths/accelerate-app-development-using-github-copilot/"
      ],
      [
        "Microsoft Learn · Unit testing with GitHub Copilot",
        "https://learn.microsoft.com/en-us/training/modules/develop-unit-tests-using-github-copilot-tools/"
      ]
    ]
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
    description: topic.tip + ' Compare three hands-on formats.'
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
module.exports = { siteUrl, portfolioCard, pages, notFound, categories, navigation, workshopTopics }
