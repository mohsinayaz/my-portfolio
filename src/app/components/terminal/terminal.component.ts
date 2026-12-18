import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { contributions, navItems, profile, projects, roles, skillGroups } from '../../data/portfolio.data';

interface Line {
  kind: 'in' | 'out';
  text: string;
  href?: string;
}

const HELP = [
  'help         show this list',
  'whoami       who this site is about',
  'skills       tech stack by group',
  'projects     shipped work',
  'experience   roles, newest first',
  'opensource   open-source contributions',
  'contact      email and profiles',
  'cv           open the CV',
  'open <name>  jump to a section, e.g. open projects',
  'clear        clear the screen',
];

/** A small working terminal: visitors type commands to read the portfolio. */
@Component({
  selector: 'app-terminal',
  standalone: true,
  templateUrl: './terminal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TerminalComponent {
  readonly lines = signal<Line[]>([
    { kind: 'in', text: 'whoami' },
    { kind: 'out', text: `${profile.name}, ${profile.role}` },
    { kind: 'in', text: 'cat availability.txt' },
    { kind: 'out', text: profile.availability },
    { kind: 'out', text: 'Type "help" and press Enter to explore.' },
  ]);

  private readonly screen = viewChild.required<ElementRef<HTMLElement>>('screen');
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private history: string[] = [];
  private cursor = 0;

  focus(input: HTMLInputElement): void {
    input.focus({ preventScroll: true });
  }

  submit(input: HTMLInputElement): void {
    const command = input.value.trim();
    input.value = '';
    if (!command) return;
    this.history.push(command);
    this.cursor = this.history.length;

    if (command.toLowerCase() === 'clear') {
      this.lines.set([]);
      return;
    }
    this.lines.update((lines) => [...lines, { kind: 'in' as const, text: command }, ...this.run(command)].slice(-80));
    // Keep the newest output in view.
    afterNextRender(
      () => {
        const el = this.screen().nativeElement;
        el.scrollTop = el.scrollHeight;
      },
      { injector: this.injector },
    );
  }

  /** Arrow up and down walk through earlier commands. */
  recall(event: Event, input: HTMLInputElement, step: number): void {
    if (!this.history.length) return;
    event.preventDefault();
    this.cursor = Math.min(Math.max(this.cursor + step, 0), this.history.length);
    input.value = this.history[this.cursor] ?? '';
  }

  private run(command: string): Line[] {
    const out = (text: string, href?: string): Line => ({ kind: 'out', text, href });
    const [name, ...rest] = command.toLowerCase().split(/\s+/);
    const arg = rest.join(' ');

    switch (name) {
      case 'help':
        return HELP.map((text) => out(text));
      case 'whoami':
        return [out(`${profile.name}, ${profile.role}`), out(profile.location)];
      case 'skills':
        return skillGroups.map((group) => out(`${group.name}: ${group.items.join(', ')}`));
      case 'projects':
        return projects.map((project) => out(`${project.name}  (${project.stack.join(', ')})`, project.url));
      case 'experience':
        return roles.map((role) => out(`${role.period}  ${role.title} at ${role.company}`));
      case 'opensource':
        return contributions.map((item) => out(item.name, item.url));
      case 'contact':
        return [
          out(profile.email, `mailto:${profile.email}`),
          out('linkedin.com/in/mohsinayaz', profile.linkedin),
          out('github.com/mohsinayaz', profile.github),
        ];
      case 'cv':
        this.document.defaultView?.open(profile.cv, '_blank', 'noopener');
        return [out('Opening the CV in a new tab.')];
      case 'open': {
        const target = navItems.find((item) => item.id === arg || item.label.toLowerCase() === arg);
        if (!target) return [out(`No section called "${arg}". Try: ${navItems.map((item) => item.id).join(', ')}`)];
        this.document.getElementById(target.id)?.scrollIntoView({ block: 'start' });
        return [out(`Jumped to ${target.label}.`)];
      }
      default:
        return [out(`Command not found: ${name}. Type "help" to see what works.`)];
    }
  }
}
