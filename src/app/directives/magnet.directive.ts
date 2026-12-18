import { Directive, ElementRef, HostListener, inject } from '@angular/core';

/**
 * Pulls the host a few pixels towards the pointer while it hovers, then lets it spring back.
 * Writes `--bx` / `--by` (pixels); `.btn` in styles.scss uses them in its transform.
 */
@Directive({ selector: '[appMagnet]', standalone: true })
export class MagnetDirective {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly enabled =
    typeof matchMedia === 'function' &&
    matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;

  @HostListener('pointermove', ['$event'])
  onMove(event: PointerEvent): void {
    if (!this.enabled) return;
    const rect = this.el.getBoundingClientRect();
    const x = event.clientX - (rect.left + rect.width / 2);
    const y = event.clientY - (rect.top + rect.height / 2);
    this.el.style.setProperty('--bx', `${(x * 0.22).toFixed(1)}px`);
    this.el.style.setProperty('--by', `${(y * 0.3).toFixed(1)}px`);
  }

  @HostListener('pointerleave')
  onLeave(): void {
    this.el.style.setProperty('--bx', '0px');
    this.el.style.setProperty('--by', '0px');
  }
}
