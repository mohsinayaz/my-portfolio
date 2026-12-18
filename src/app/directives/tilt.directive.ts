import { Directive, ElementRef, HostListener, inject } from '@angular/core';

/**
 * Tracks the pointer over the host and exposes it as CSS variables:
 * `--mx` / `--my` (pixels, for the `.spot` highlight) and `--tilt-x` / `--tilt-y`
 * (degrees, for the `.tilt` lean). See both classes in styles.scss.
 */
@Directive({ selector: '[appTilt]', standalone: true })
export class TiltDirective {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly fine = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
  private readonly still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  @HostListener('pointermove', ['$event'])
  onMove(event: PointerEvent): void {
    if (!this.fine) return;
    const rect = this.el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    this.el.style.setProperty('--mx', `${x.toFixed(0)}px`);
    this.el.style.setProperty('--my', `${y.toFixed(0)}px`);
    if (this.still) return;
    this.el.style.setProperty('--tilt-x', `${(-(y / rect.height - 0.5) * 7).toFixed(2)}deg`);
    this.el.style.setProperty('--tilt-y', `${((x / rect.width - 0.5) * 9).toFixed(2)}deg`);
  }

  @HostListener('pointerleave')
  onLeave(): void {
    this.el.style.setProperty('--tilt-x', '0deg');
    this.el.style.setProperty('--tilt-y', '0deg');
  }
}
