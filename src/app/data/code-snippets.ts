/** What the 3D editor types while each page section is on screen (same order as `navItems`). */
export interface CodeSnippet {
  file: string;
  language: 'ts' | 'sh';
  code: string;
}

export const codeSnippets: CodeSnippet[] = [
  {
    file: 'mohsin-ayaz.component.ts',
    language: 'ts',
    code: `@Component({
  selector: 'app-mohsin-ayaz',
  standalone: true,
})
export class MohsinAyaz {
  role = 'Senior Frontend Engineer';
  stack = ['Angular', 'React', 'Vue'];
  experience = signal('7+ years');
  location = 'Karachi, Pakistan';

  build(idea: Product) {
    return this.ship(idea, { polished: true });
  }
}`,
  },
  {
    file: 'about.ts',
    language: 'ts',
    code: `export const about = {
  focus: ['enterprise', 'SaaS', 'CMS'],
  homeGround: 'Angular',
  alsoShips: ['React', 'Vue 3'],
  led: '2 junior Angular developers',
  owns: ['code reviews', 'standards'],
  clients: 'international',
};`,
  },
  {
    file: 'process.ts',
    language: 'ts',
    code: `const release = pipe(
  plan,
  collaborate,
  code,
  deploy,
);`,
  },
  {
    file: 'career.ts',
    language: 'ts',
    code: `const career$ = from([
  { at: 'IOMechs', since: 2019 },
  { at: 'Cluster Valley', since: 2021 },
  { at: 'OnlineCVrocks', since: 2025 },
  { at: 'NexTech Solutions', since: 2025 },
  { at: 'Centricdxb', since: 2025 },
]).pipe(
  map((role) => role.at),
  // still shipping
);`,
  },
  {
    file: 'projects.ts',
    language: 'ts',
    code: `export const projects = [
  'ICPlan',
  'Online CV Rocks',
  'Pulse Checker',
  'Prime Event Personnel',
];`,
  },
  {
    file: 'skills.ts',
    language: 'ts',
    code: `type Framework = 'Angular' | 'React' | 'Vue 3';
type State = 'RxJS' | 'NgRx' | 'Signals';

const daily: Skill[] = [
  'TypeScript',
  'Angular Material',
  'Tailwind CSS',
  'REST APIs',
  'WebSockets',
  'Firebase',
];`,
  },
  {
    file: 'open-source.sh',
    language: 'sh',
    code: `$ git log --author="mohsin" --oneline
a41c9e2 feat: ngx-device-detector
7be03d1 feat: ng-chatlist
c95f0aa feat: angular-year-calendar

$ hacktoberfest --years
2019 2020 2021 2022 2023 2024`,
  },
  {
    file: 'contact.ts',
    language: 'ts',
    code: `export async function sayHello() {
  await send({
    to: 'mohsin.ayaz.dev@gmail.com',
    subject: 'Frontend role',
  });
}

// onsite in Karachi, hybrid or remote`,
  },
];
