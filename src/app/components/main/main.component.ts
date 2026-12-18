import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  NgZone,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { codeSnippets } from '../../data/code-snippets';
import {
  contributions,
  education,
  facts,
  navItems,
  processSteps,
  profile,
  projects,
  roles,
  skillGroups,
} from '../../data/portfolio.data';
import { MagnetDirective } from '../../directives/magnet.directive';
import { TiltDirective } from '../../directives/tilt.directive';
import { TerminalComponent } from '../terminal/terminal.component';
import type { DevScene, ScenePose } from '../../three/dev-scene';

/** Where the 3D editor sits for each section on wide screens (same order as `navItems`). */
const WIDE_POSES: ScenePose[] = [
  { x: 0.46, y: 0.1, scale: 0.92, turn: -0.3, alpha: 1 }, // home
  { x: -0.64, y: 0.0, scale: 0.66, turn: 0.4, alpha: 1 }, // about
  { x: 0.7, y: -0.2, scale: 0.6, turn: -0.44, alpha: 1 }, // process
  { x: 0.68, y: 0.1, scale: 0.64, turn: -0.44, alpha: 1 }, // experience
  { x: 0.0, y: 0.4, scale: 1.1, turn: 0.0, alpha: 0 }, // projects: the gallery needs the whole width
  { x: -0.68, y: -0.5, scale: 0.6, turn: 0.44, alpha: 1 }, // skills
  { x: 0.68, y: 0.2, scale: 0.64, turn: -0.44, alpha: 1 }, // open source
  { x: 0.7, y: -0.1, scale: 0.62, turn: -0.42, alpha: 1 }, // contact
];

/** On narrow screens it only appears in the hero, where the template reserves room for it. */
const NARROW_POSES: ScenePose[] = WIDE_POSES.map((_, i) => ({
  x: 0,
  y: 0,
  scale: 0.6,
  turn: i === 0 ? -0.12 : 0,
  alpha: i === 0 ? 1 : 0,
}));

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);

/** One entry of the command palette. */
interface Command {
  label: string;
  hint: string;
  run: () => void;
}

@Component({
  selector: 'app-main',
  standalone: true,
  imports: [TiltDirective, MagnetDirective, TerminalComponent],
  templateUrl: './main.component.html',
  styleUrls: ['./main.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MainComponent {
  readonly profile = profile;
  readonly navItems = navItems;
  readonly facts = facts;
  readonly processSteps = processSteps;
  readonly roles = roles;
  readonly projects = projects;
  readonly skillGroups = skillGroups;
  readonly contributions = contributions;
  readonly education = education;
  readonly year = new Date().getFullYear();
  /** Current time in Karachi, shown in the footer and refreshed every 30 seconds. */
  readonly localTime = signal(this.karachiTime());
  /** True for a moment after the footer's copy button puts the email on the clipboard. */
  readonly copied = signal(false);

  /** About text split into words, each with its position in the whole text (0 to 1) for the scroll highlight. */
  readonly aboutWords = (() => {
    const paragraphs = profile.about.map((text) => text.split(' '));
    const total = paragraphs.reduce((sum, words) => sum + words.length, 0);
    let index = 0;
    return paragraphs.map((words) => words.map((word) => ({ word, at: index++ / total })));
  })();
  /** Skills as two long rows for the scroll-driven marquee. */
  readonly marquee = (() => {
    const all = skillGroups.flatMap((group) => group.items);
    const half = Math.ceil(all.length / 2);
    return [all.slice(0, half), all.slice(half)].map((row) => [...row, ...row]);
  })();

  readonly activeSection = signal(navItems[0].id);
  readonly menuOpen = signal(false);
  readonly scrolled = signal(false);
  /** Which step of the Process story is on screen (0 to 4). */
  readonly stage = signal(0);
  /** False when WebGL is unavailable; the page then shows a static backdrop. */
  readonly sceneReady = signal(false);

  /** Command palette (Ctrl+K): jump to a section or run a quick action. */
  readonly paletteOpen = signal(false);
  readonly query = signal('');
  readonly picked = signal(0);
  readonly commands = computed<Command[]>(() => {
    const win = this.document.defaultView!;
    const all: Command[] = [
      ...this.navItems.map((item) => ({ label: `Go to ${item.label}`, hint: 'section', run: () => this.scrollTo(item.id) })),
      { label: 'Download CV', hint: 'file', run: () => win.open(this.profile.cv, '_blank', 'noopener') },
      { label: 'Send an email', hint: 'contact', run: () => (win.location.href = `mailto:${this.profile.email}`) },
      { label: 'Copy email address', hint: 'contact', run: () => void win.navigator.clipboard?.writeText(this.profile.email) },
      { label: 'Open GitHub', hint: 'link', run: () => win.open(this.profile.github, '_blank', 'noopener') },
      { label: 'Open LinkedIn', hint: 'link', run: () => win.open(this.profile.linkedin, '_blank', 'noopener') },
    ];
    const q = this.query().trim().toLowerCase();
    return q ? all.filter((command) => command.label.toLowerCase().includes(q)) : all;
  });

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('scene');
  private readonly anchor = viewChild.required<ElementRef<HTMLElement>>('sceneAnchor');
  private readonly siteFooter = viewChild.required<ElementRef<HTMLElement>>('siteFooter');
  private readonly process = viewChild.required<ElementRef<HTMLElement>>('process');
  private readonly gallery = viewChild.required<ElementRef<HTMLElement>>('gallery');
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly galleryCount = viewChild.required<ElementRef<HTMLElement>>('galleryCount');
  private readonly cursorRing = viewChild.required<ElementRef<HTMLElement>>('cursorRing');
  private readonly paletteInput = viewChild<ElementRef<HTMLInputElement>>('paletteInput');
  private lastFocus: HTMLElement | null = null;
  private readonly zone = inject(NgZone);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private field?: DevScene;
  private sectionTops: number[] = [];
  private reveals: HTMLElement[] = [];
  private scrubbed: HTMLElement[] = [];
  private galleryTravel = 0;
  /** Scroll position that trails the real one; scroll-driven motion follows it so it glides instead of stepping. */
  private smoothY = 0;
  /** How far the 3D layer is shifted up and shrunk so it stays in the space above the footer. */
  private sceneLift = 0;
  private sceneScale = 1;
  private gliding = false;
  private reduced = false;

  constructor() {
    // The palette's field exists only while it is open; focus it as soon as it is rendered.
    effect(() => this.paletteInput()?.nativeElement.focus());
    afterNextRender(() => this.zone.runOutsideAngular(() => this.init()));
    afterNextRender(() => {
      const timer = setInterval(() => this.localTime.set(this.karachiTime()), 30_000);
      this.destroyRef.onDestroy(() => clearInterval(timer));
    });
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  /** Pointer position in the 3D layer's own -1..1 space, undoing the shift and shrink above the footer. */
  private scenePoint(e: PointerEvent): [number, number] {
    const win = this.document.defaultView!;
    const w = win.innerWidth;
    const h = win.innerHeight;
    const x = (e.clientX - w / 2) / this.sceneScale + w / 2;
    const y = (e.clientY - (h - this.sceneLift) / 2) / this.sceneScale + h / 2;
    return [(x / w) * 2 - 1, (y / h) * 2 - 1];
  }

  copyEmail(): void {
    const win = this.document.defaultView;
    void win?.navigator.clipboard?.writeText(this.profile.email).then(() => {
      this.copied.set(true);
      win.setTimeout(() => this.copied.set(false), 1800);
    });
  }

  private karachiTime(): string {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Karachi', hour: 'numeric', minute: '2-digit' }).format(new Date());
  }

  goTo(event: Event, id: string): void {
    event.preventDefault();
    this.menuOpen.set(false);
    this.scrollTo(id);
  }

  @HostListener('document:keydown', ['$event'])
  onKey(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.paletteOpen() ? this.closePalette() : this.openPalette();
    } else if (event.key === 'Escape' && this.paletteOpen()) {
      this.closePalette();
    }
  }

  openPalette(): void {
    this.lastFocus = this.document.activeElement as HTMLElement | null;
    this.menuOpen.set(false);
    this.query.set('');
    this.picked.set(0);
    this.paletteOpen.set(true);
  }

  closePalette(): void {
    this.paletteOpen.set(false);
    this.lastFocus?.focus?.({ preventScroll: true });
  }

  onQuery(value: string): void {
    this.query.set(value);
    this.picked.set(0);
  }

  movePick(event: Event, step: number): void {
    event.preventDefault();
    const count = this.commands().length;
    if (count) this.picked.update((index) => (index + step + count) % count);
  }

  runCommand(command: Command | undefined): void {
    if (!command) return;
    this.closePalette();
    command.run();
  }

  private scrollTo(id: string): void {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', `#${id}`);
  }

  host(url: string): string {
    return new URL(url).host.replace(/^www\./, '');
  }

  private async init(): Promise<void> {
    const win = this.document.defaultView!;
    const wide = win.matchMedia('(min-width: 1024px)');
    const reduced = win.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.reduced = reduced;
    // One animation loop runs while the trailing position is still catching up with the real one.
    // The catch-up rate is tied to elapsed time, so it feels the same on 60Hz and 144Hz screens.
    let last = performance.now();
    const glide = (now: number) => {
      const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
      last = now;
      const gap = win.scrollY - this.smoothY;
      this.smoothY = this.reduced || Math.abs(gap) < 0.5 ? win.scrollY : this.smoothY + gap * (1 - Math.exp(-dt * 9));
      this.syncScroll();
      if (this.smoothY !== win.scrollY) requestAnimationFrame(glide);
      else this.gliding = false;
    };
    const onScroll = () => {
      if (this.gliding) return;
      this.gliding = true;
      last = performance.now();
      requestAnimationFrame(glide);
    };
    const relayout = () => {
      this.smoothY = win.scrollY;
      this.measure(wide.matches && !reduced);
      this.field?.resize();
      this.syncScroll();
    };
    const root = this.document.documentElement;
    const onPointer = (e: PointerEvent) => {
      this.field?.setPointer(...this.scenePoint(e));
      // A soft light in the backdrop follows the pointer.
      root.style.setProperty('--px', `${e.clientX}px`);
      root.style.setProperty('--py', `${e.clientY}px`);
    };
    // The 3D keys sit behind the page, so presses are read from the window: a click that is not
    // on a link, button or field presses the key under the pointer.
    const onPress = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('a, button, input, [role="dialog"]')) return;
      this.field?.press(...this.scenePoint(e));
    };
    const onVisibility = () => (this.document.hidden ? this.field?.stop() : this.field?.start());
    const onBreakpoint = () => {
      this.field?.setPoses(wide.matches ? WIDE_POSES : NARROW_POSES);
      relayout();
    };

    win.addEventListener('scroll', onScroll, { passive: true });
    win.addEventListener('resize', relayout);
    win.addEventListener('pointermove', onPointer, { passive: true });
    win.addEventListener('pointerdown', onPress);

    // A ring trails the pointer and grows over anything clickable (mouse users only).
    const ring = this.cursorRing().nativeElement;
    let ringLoop = 0;
    if (!reduced && win.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const target = { x: -100, y: -100 };
      const at = { x: -100, y: -100 };
      // Time-based easing so the ring keeps up the same way at 60, 120 or 144 Hz.
      let last = 0;
      const follow = (now: number) => {
        const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
        last = now;
        const k = 1 - Math.exp(-dt * 38);
        at.x += (target.x - at.x) * k;
        at.y += (target.y - at.y) * k;
        ring.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`;
        if (Math.abs(target.x - at.x) + Math.abs(target.y - at.y) > 0.3) {
          ringLoop = requestAnimationFrame(follow);
        } else {
          ringLoop = 0;
          last = 0;
        }
      };
      const onRingMove = (e: PointerEvent) => {
        target.x = e.clientX;
        target.y = e.clientY;
        // First appearance: start at the pointer instead of sliding in from the corner.
        if (!ring.classList.contains('is-on')) {
          at.x = target.x;
          at.y = target.y;
        }
        ring.classList.add('is-on');
        ring.classList.toggle('is-over', !!(e.target as HTMLElement).closest?.('a, button, input, .chip, [role="option"]'));
        if (!ringLoop) ringLoop = requestAnimationFrame(follow);
      };
      const onRingLeave = () => ring.classList.remove('is-on');
      win.addEventListener('pointermove', onRingMove, { passive: true });
      this.document.documentElement.addEventListener('pointerleave', onRingLeave);
      this.destroyRef.onDestroy(() => {
        cancelAnimationFrame(ringLoop);
        win.removeEventListener('pointermove', onRingMove);
        this.document.documentElement.removeEventListener('pointerleave', onRingLeave);
      });
    }
    wide.addEventListener('change', onBreakpoint);
    this.document.addEventListener('visibilitychange', onVisibility);
    // Images and fonts change section heights after first paint.
    const observer = new ResizeObserver(relayout);
    observer.observe(this.document.body);

    this.destroyRef.onDestroy(() => {
      win.removeEventListener('scroll', onScroll);
      win.removeEventListener('resize', relayout);
      win.removeEventListener('pointermove', onPointer);
      win.removeEventListener('pointerdown', onPress);
      wide.removeEventListener('change', onBreakpoint);
      this.document.removeEventListener('visibilitychange', onVisibility);
      observer.disconnect();
      this.field?.destroy();
    });

    this.reveals = Array.from(this.document.querySelectorAll<HTMLElement>('[data-reveal]'));
    this.scrubbed = Array.from(this.document.querySelectorAll<HTMLElement>('[data-progress]'));
    relayout();

    try {
      // three.js loads in its own chunk so the text is readable before the scene is.
      const { DevScene } = await import('../../three/dev-scene');
      this.field = new DevScene(this.canvas().nativeElement, {
        snippets: codeSnippets,
        poses: wide.matches ? WIDE_POSES : NARROW_POSES,
        reducedMotion: reduced,
        compact: !wide.matches,
      });
      this.syncScroll();
      this.field.start();
      this.zone.run(() => this.sceneReady.set(true));
    } catch (error) {
      console.warn('3D scene unavailable, showing the static backdrop instead.', error);
    }
  }

  /** Reads layout once per resize: section positions and how far the project gallery has to travel sideways. */
  private measure(pinGallery: boolean): void {
    const win = this.document.defaultView!;
    const gallery = this.gallery().nativeElement;
    const track = this.track().nativeElement;
    // On wide screens the gallery is pinned and vertical scroll moves it sideways;
    // the section is made as tall as that sideways distance.
    this.galleryTravel = pinGallery ? Math.max(track.scrollWidth - win.innerWidth, 0) : 0;
    gallery.style.height = pinGallery ? `${win.innerHeight + this.galleryTravel}px` : '';
    gallery.classList.toggle('is-pinned', pinGallery);
    if (!pinGallery) track.style.transform = '';

    this.sectionTops = this.navItems.map(({ id }) => {
      const el = this.document.getElementById(id);
      return el ? el.getBoundingClientRect().top + win.scrollY : 0;
    });
  }

  /** Turns the scroll position into everything that depends on it. Runs at most once per frame. */
  private syncScroll(): void {
    const win = this.document.defaultView!;
    const vh = win.innerHeight;
    const tops = this.sectionTops;
    const y = win.scrollY + vh * 0.4;
    // Element positions as they would be at the trailing scroll position.
    const lag = win.scrollY - this.smoothY;
    let index = 0;
    for (let i = 0; i < tops.length; i++) if (y >= tops[i]) index = i;
    const pageHeight = this.document.documentElement.scrollHeight;
    if (win.scrollY + vh >= pageHeight - 4) index = tops.length - 1;

    // The 3D editor only starts moving to its next position shortly before the next section arrives,
    // however tall the current one is (the pinned sections are several screens long).
    let progress = index;
    if (index < tops.length - 1) {
      const lead = Math.min(vh * 0.6, tops[index + 1] - tops[index]);
      progress += clamp01(1 - (tops[index + 1] - y) / lead);
    }
    // Below the lg breakpoint the hero reserves a box for the editor; the scene fills it.
    const box = this.anchor().nativeElement.getBoundingClientRect();
    this.field?.setAnchor(
      box.width > 0 ? { centerX: box.left + box.width / 2, centerY: box.top + box.height / 2, width: box.width * 0.84 } : null,
    );
    this.field?.setProgress(progress);

    // The 3D layer is fixed to the window, so the solid footer would slide over it. On wide screens
    // push the layer up by however much of the footer is showing, so the editor rides up with the page.
    // On wide screens, once the footer shows, centre the layer in the space above it and shrink it to fit.
    const footerTop = this.siteFooter().nativeElement.getBoundingClientRect().top;
    const lift = box.width > 0 ? 0 : Math.min(Math.max(0, vh - footerTop), vh * 0.6);
    this.sceneLift = lift;
    this.sceneScale = Math.max((vh - lift) / vh, 0.4);
    this.canvas().nativeElement.style.transform =
      lift > 0 ? `translate3d(0, ${(-lift / 2).toFixed(1)}px, 0) scale(${this.sceneScale.toFixed(4)})` : '';

    // Page progress: the bar under the header.
    const page = clamp01(this.smoothY / Math.max(pageHeight - vh, 1));
    this.document.documentElement.style.setProperty('--page', page.toFixed(4));

    // Everything below first reads all positions, then writes all styles. Mixing the two would make
    // the browser recalculate layout once per element on every frame.
    const story = this.process().nativeElement;
    const storyTop = story.getBoundingClientRect().top + lag;
    const galleryTop = this.gallery().nativeElement.getBoundingClientRect().top + lag;
    const scrubRects = this.scrubbed.map((el) => el.getBoundingClientRect());
    const revealTops = this.reveals.map((el) => el.getBoundingClientRect().top + lag);

    // Process story: the pinned panel stays put while the scroll position picks the card.
    const done = clamp01(-storyTop / Math.max(story.offsetHeight - vh, 1));
    story.style.setProperty('--story', done.toFixed(4));
    story.style.setProperty('--card', (done * (this.processSteps.length - 1)).toFixed(4));
    const stage = Math.min(Math.floor(done * this.processSteps.length), this.processSteps.length - 1);

    // Project gallery: vertical scroll becomes sideways movement while the section is pinned.
    if (this.galleryTravel > 0) {
      const moved = clamp01(-galleryTop / this.galleryTravel);
      this.track().nativeElement.style.transform = `translate3d(${(-moved * this.galleryTravel).toFixed(1)}px, 0, 0)`;
      this.gallery().nativeElement.style.setProperty('--gallery', moved.toFixed(4));
      this.galleryCount().nativeElement.textContent = `${Math.round(moved * (this.projects.length - 1)) + 1} / ${this.projects.length}`;
    }

    // --p runs 0 to 1 while an element crosses the viewport (timeline fill, text highlight, marquee).
    this.scrubbed.forEach((el, i) => {
      const rect = scrubRects[i];
      el.style.setProperty('--p', clamp01((vh * 0.85 - rect.top - lag) / (rect.height + vh * 0.35)).toFixed(4));
    });
    // --seen runs 0 to 1 as a block enters the bottom of the screen.
    // At the very end of the page nothing can scroll further, so everything left is shown in full.
    const atEnd = win.scrollY + vh >= pageHeight - 60;
    this.reveals.forEach((el, i) => {
      const seen = atEnd ? 1 : clamp01((vh * 0.98 - revealTops[i]) / (vh * 0.2));
      el.style.setProperty('--seen', seen.toFixed(3));
    });

    const id = this.navItems[index].id;
    const scrolled = win.scrollY > 24;
    if (id !== this.activeSection() || scrolled !== this.scrolled() || stage !== this.stage()) {
      this.zone.run(() => {
        this.stage.set(stage);
        this.activeSection.set(id);
        this.scrolled.set(scrolled);
      });
    }
  }
}
