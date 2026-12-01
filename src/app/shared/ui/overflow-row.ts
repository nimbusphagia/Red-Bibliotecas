import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

interface Overflow {
  count: number;
  /** Texto de los que no caben, para el tooltip. */
  label: string;
  /** Dónde va el contador: tras el último visible, en px. */
  left: number;
}

/**
 * Lista (`<ul appOverflowRow>`) en una sola línea: deja los `<li>` que caben y,
 * si sobran, pone tras el último un círculo con cuántos quedan fuera que los
 * lista, con su texto, en un tooltip. Los que no caben se ocultan con
 * `visibility` sin salir del flujo, así se vuelven a medir al cambiar el ancho.
 * Si ni el primero cabe junto al contador se recorta a lo que queda, así que
 * debe poder truncarse.
 */
@Component({
  // Sobre el `<ul>` para que los `<li>` sigan siendo hijos directos de la lista.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'ul[appOverflowRow]',
  imports: [HlmBadgeImports, HlmTooltipImports],
  host: { class: 'relative flex min-w-0 flex-nowrap items-center overflow-hidden *:shrink-0' },
  template: `
    <ng-content />
    <li
      #counter
      data-overflow-counter
      class="absolute top-1/2 flex -translate-y-1/2"
      [class.invisible]="!overflow()"
      [attr.aria-hidden]="overflow() ? null : true"
      [style.left.px]="overflow()?.left ?? 0"
    >
      <span
        hlmBadge
        variant="secondary"
        class="min-w-5 rounded-full px-1.5 text-muted-foreground tabular-nums"
        [attr.tabindex]="overflow() ? 0 : null"
        [hlmTooltip]="overflow()?.label ?? ''"
      >
        <span aria-hidden="true">+{{ overflow()?.count ?? 9 }}</span>
        <span class="sr-only">y además: {{ overflow()?.label }}</span>
      </span>
    </li>
  `,
})
export class OverflowRow {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly counter = viewChild.required<ElementRef<HTMLElement>>('counter');
  protected readonly overflow = signal<Overflow | undefined>(undefined);

  constructor() {
    const observer = new ResizeObserver(() => this.overflow.set(this.fit()));
    observer.observe(this.host);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  private fit(): Overflow | undefined {
    const items = (Array.from(this.host.children) as HTMLElement[]).filter(
      (el) => !el.hasAttribute('data-overflow-counter'),
    );
    for (const el of items) {
      el.style.visibility = '';
      el.style.maxWidth = '';
    }
    const end = (el: HTMLElement) => el.offsetLeft + el.offsetWidth;
    const width = this.host.clientWidth;
    if (!items.length || end(items[items.length - 1]) <= width) return undefined;

    const gap = parseFloat(getComputedStyle(this.host).columnGap) || 0;
    const room = width - gap - this.counter().nativeElement.offsetWidth;
    let n = 0;
    while (n < items.length && end(items[n]) <= room) n++;
    if (!n) {
      items[0].style.maxWidth = `${Math.max(room, 0)}px`;
      n = 1;
    }
    const rest = items.slice(n);
    for (const el of rest) el.style.visibility = 'hidden';
    return {
      count: rest.length,
      label: rest.map((el) => el.textContent!.replace(/\s+/g, ' ').trim()).join(', '),
      left: end(items[n - 1]) + gap,
    };
  }
}
