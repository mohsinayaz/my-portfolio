export interface NavItem {
  id: string;
  label: string;
}

export interface Role {
  title: string;
  company: string;
  period: string;
  points: string[];
}

export interface Project {
  name: string;
  stack: string[];
  summary: string;
  image: string;
  url: string;
}

export interface SkillGroup {
  name: string;
  items: string[];
}

export interface Contribution {
  name: string;
  summary: string;
  url: string;
}

export const profile = {
  name: 'Mohsin Ayaz',
  role: 'Senior Frontend Engineer',
  location: 'Karachi, Pakistan',
  email: 'mohsin.ayaz.dev@gmail.com',
  linkedin: 'https://www.linkedin.com/in/mohsinayaz/',
  github: 'https://github.com/mohsinayaz',
  cv: 'Mohsin-Ayaz-CV.pdf',
  intro:
    'I build Angular, React and Vue applications for enterprise and SaaS teams, from the first component to the production release.',
  about: [
    'I have spent more than seven years on the frontend of enterprise, SaaS and CMS-driven products. Angular is my home ground, and I ship production work in React and Vue 3 as well.',
    'At Cluster Valley I led a team of two junior Angular developers and owned code reviews, coding standards and delivery milestones. I have also built SaaS products from scratch: architecture, reusable components, authentication and real-time data over WebSockets and Firebase.',
    'I work directly with international clients on requirements, demos and delivery, and I have contributed to open source through six consecutive Hacktoberfest years.',
  ],
  availability: 'Open to onsite roles in Karachi, hybrid, and remote positions across time zones.',
};

export const navItems: NavItem[] = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'process', label: 'Process' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
  { id: 'community', label: 'Open source' },
  { id: 'contact', label: 'Contact' },
];

export const facts = [
  { value: '7+ years', label: 'building frontends' },
  { value: 'Angular, React, Vue', label: 'in production' },
  { value: 'Centricdxb', label: 'current team' },
];

export interface ProcessStep {
  name: string;
  title: string;
  text: string;
}

/** The scroll story in the Process section: one card per step. */
export const processSteps: ProcessStep[] = [
  {
    name: 'Planning',
    title: 'Start from the requirements',
    text: 'I gather requirements with clients and designers, then break the work into components and milestones.',
  },
  {
    name: 'Working',
    title: 'Stay in step with the team',
    text: 'Sprint planning, daily stand-ups and backlog refinement keep design, backend and QA moving together.',
  },
  {
    name: 'Coding',
    title: 'Build typed, reusable components',
    text: 'TypeScript, RxJS, lazy-loaded routes and shared services, written to be reused on the next screen.',
  },
  {
    name: 'Executing',
    title: 'Review, optimize, release',
    text: 'Every change goes through code review, performance gets profiled in Chrome DevTools, then it ships.',
  },
  {
    name: 'Success',
    title: 'Delivered on schedule',
    text: 'Client-facing products released on committed timelines, with fewer regression bugs reaching QA.',
  },
];

export const roles: Role[] = [
  {
    title: 'Frontend Developer',
    company: 'Centricdxb',
    period: 'June 2025 – Present',
    points: [
      'Own features end-to-end on production Angular and React applications for enterprise clients.',
      'Build reusable UI components with Ant Design and Angular Material that cut duplicate code and shorten delivery of new screens.',
      'Customize Pimcore (Twig) templates so non-technical teams manage content-driven pages on their own.',
      'Improve load and render performance with lazy loading, bundle optimization and efficient change detection.',
    ],
  },
  {
    title: 'Frontend Developer (Contract)',
    company: 'NexTech Solutions',
    period: 'April 2025 – May 2025',
    points: [
      'Delivered custom WordPress websites end-to-end: theme development, plugin setup and content structure.',
      'Turned design mockups into pixel-accurate, mobile-first layouts with full cross-browser support.',
    ],
  },
  {
    title: 'Freelance Frontend Developer',
    company: 'OnlineCVrocks',
    period: 'January 2025 – March 2025',
    points: [
      'Built a SaaS resume builder from scratch in Vue 3 and Vuetify.',
      'Integrated Firebase Realtime Database and single sign-on with Google, LinkedIn and Microsoft.',
      'Managed the client relationship directly: requirements, demos, scope changes and delivery.',
    ],
  },
  {
    title: 'Software Engineer',
    company: 'Cluster Valley',
    period: 'September 2021 – November 2024',
    points: [
      'Led a team of two junior Angular developers: assigned tasks, mentored on architecture and RxJS, reviewed all code before merge.',
      'Designed and scaled Angular frontends for multiple client products with modular architecture, lazy-loaded routes and shared services.',
      'Integrated REST APIs and WebSocket streams with authentication, error states and real-time UI updates.',
      'Set coding standards and a code review checklist that reduced regression bugs reaching QA.',
    ],
  },
  {
    title: 'Associate Software Engineer',
    company: 'IOMechs',
    period: 'April 2019 – July 2021',
    points: [
      'Developed features and reusable components for large-scale Angular applications serving enterprise users.',
      'Translated UI/UX designs into accessible, responsive interfaces and delivered React.js features on selected projects.',
    ],
  },
];

export const projects: Project[] = [
  {
    name: 'ICPlan',
    stack: ['Angular', 'Angular Material'],
    summary:
      'Internal communications planning tool with activity plotting, real-time updates, reusable templates and protected file storage.',
    image: 'projects/icplan.webp',
    url: 'https://www.icplan.com/',
  },
  {
    name: 'Online CV Rocks',
    stack: ['Vue 3', 'Vuetify', 'Firebase'],
    summary:
      'SaaS resume platform where people build CVs and share them through public profile links, with single sign-on and a live dashboard.',
    image: 'projects/online-cv-rocks.webp',
    url: 'https://dev-my.onlinecv.rocks/',
  },
  {
    name: 'Pulse Checker',
    stack: ['Angular', 'NestJS', 'WebSockets'],
    summary:
      'Real-time audience feedback app that captures live responses during talks and shows audience sentiment as it changes.',
    image: 'projects/pulse-checker.webp',
    url: 'https://pulsechecker.netlify.com',
  },
  {
    name: 'Prime Event Personnel',
    stack: ['React', 'Tailwind CSS', 'Formik', 'Firebase'],
    summary:
      'Job marketplace for the event industry: businesses post jobs and track proposals, workers apply and follow their status.',
    image: 'projects/prime-event.webp',
    url: 'https://prime-event-personnel.web.app/',
  },
  {
    name: 'Groves Restaurant',
    stack: ['Angular 19', 'Tailwind CSS'],
    summary:
      'Restaurant management app with menu management, order tracking and a customer feedback system.',
    image: 'projects/groves.webp',
    url: 'https://groves-restaurant.netlify.app/',
  },
  {
    name: 'Vue Q&A App',
    stack: ['Vue 3', 'Firebase'],
    summary:
      'Questionnaire app with five-question navigation that leads into category and product pages, driven by real-time data.',
    image: 'projects/vue-qa.webp',
    url: 'https://vue-app-questions-and-answers.web.app/',
  },
  {
    name: 'Create Notes',
    stack: ['React'],
    summary: 'Sticky notes web app with dynamic state management and persistent storage.',
    image: 'projects/create-notes.webp',
    url: 'https://mohsinayaz.github.io/create-notes',
  },
];

export const skillGroups: SkillGroup[] = [
  { name: 'Frameworks', items: ['Angular', 'RxJS', 'NgRx', 'React', 'Vue 3', 'NestJS'] },
  { name: 'Languages', items: ['TypeScript', 'JavaScript (ES6+)', 'HTML5', 'CSS3', 'SCSS'] },
  {
    name: 'UI and styling',
    items: ['Angular Material', 'Ant Design', 'Vuetify', 'Tailwind CSS', 'Bootstrap', 'Responsive design', 'Accessible design'],
  },
  {
    name: 'APIs and data',
    items: ['REST APIs', 'WebSockets', 'Firebase Realtime Database', 'Firebase Authentication', 'Single sign-on', 'Formik', 'Yup'],
  },
  { name: 'CMS', items: ['Pimcore (Twig)', 'WordPress themes and plugins'] },
  {
    name: 'Quality and tools',
    items: ['Performance optimization', 'Chrome DevTools', 'Code reviews', 'Git and GitHub', 'Agile and Scrum', 'Cursor AI'],
  },
];

export const contributions: Contribution[] = [
  {
    name: 'ngx-device-detector',
    summary: 'Contributor to a widely adopted Angular device detection library.',
    url: 'https://ahsanayaz.github.io/ngx-device-detector/',
  },
  {
    name: 'ng-chatlist',
    summary: 'Contributor to a chat-based Angular component project.',
    url: 'https://shehrozkhannn.github.io/ng-chatlist/',
  },
  {
    name: 'Angular Year Calendar',
    summary: 'Year calendar library for Angular built on date-fns and the CDK.',
    url: 'https://iomechs.github.io/angular-year-calendar/demo/',
  },
  {
    name: 'Hacktoberfest 2019–2024',
    summary: 'Contributed to open-source projects for six consecutive years.',
    url: 'https://hacktoberfest.com/',
  },
];

export const education = {
  title: 'Advanced Diploma in Software Engineering (ADSE)',
  school: 'Aptech Learning, Shahrah-e-Faisal Centre, Karachi',
  period: '2015 – 2018',
};
