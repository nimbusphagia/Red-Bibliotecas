import {
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { NgIcon } from '@ng-icons/core';
import { HlmBadgeImports, type BadgeVariants } from '@spartan-ng/helm/badge';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

export interface Chip {
  /** Texto completo: el que se lee, se ve al pasar por encima y lista el contador. */
  label: string;
  /**
   * Texto corto que se ve en el chip en lugar de `label` cuando no hay sitio
   * para el completo, p. ej. solo un número.
   */
  short?: string;
  variant?: BadgeVariants['variant'];
  icon?: string;
  class?: string;
  /** Clase de fondo de un punto de color delante del texto, p. ej. para un estado. */
  dot?: string;
}

/** Separación entre chips en px; la misma que `gap-1.5`. */
const GAP = 6;

/**
 * Chips en una sola línea: muestra los que caben y, si sobran, un círculo con
 * cuántos quedan fuera que los lista en un tooltip. Para saber cuántos caben
 * pinta todos en una capa invisible y mide su ancho cada vez que cambia el
 * espacio o los chips. Los que tienen texto corto se ven con el completo si
 * así caben tantos chips como con el corto.
 *
 * En una fila flex pide el ancho de todos los chips con el texto corto y, si
 * sobra sitio, crece hasta el de todos con el completo; si falta, se encoge a la
 * par que sus vecinos hasta dejar sitio al menos al contador. Así los vecinos
 * no se encogen mientras los chips aún pueden pasar al texto corto. Los chips
 * se alinean con `justify-*` en el propio elemento, p. ej. a la derecha con
 * `justify-end`.
 */
@Component({
  selector: 'app-overflow-chips',
  imports: [HlmBadgeImports, HlmTooltipImports, NgIcon, NgTemplateOutlet],
  host: {
    class: 'relative flex grow shrink',
    '[style.flex-basis.px]': 'short()',
    '[style.max-width.px]': 'natural()',
    '[style.min-width.px]': 'counterWidth()',
  },
  template: `
    <div
      #measure
      aria-hidden="true"
      class="pointer-events-none invisible absolute inset-x-0 top-0 flex gap-1.5 overflow-hidden"
    >
      @for (c of chips(); track $index) {
        <ng-container *ngTemplateOutlet="chip; context: { $implicit: c, compact: true }" />
      }
      <span hlmBadge variant="secondary" [class]="counterClass">+{{ chips().length }}</span>
    </div>
    <div
      #measureFull
      aria-hidden="true"
      class="pointer-events-none invisible absolute inset-x-0 top-0 flex gap-1.5 overflow-hidden"
    >
      @for (c of chips(); track $index) {
        <ng-container *ngTemplateOutlet="chip; context: { $implicit: c, compact: false }" />
      }
      <span hlmBadge variant="secondary" [class]="counterClass">+{{ chips().length }}</span>
    </div>

    <ul class="flex min-w-0 gap-1.5 overflow-hidden">
      @for (c of shown(); track $index) {
        <li class="flex">
          <ng-container *ngTemplateOutlet="chip; context: { $implicit: c, compact: compact() }" />
        </li>
      }
      @if (hidden().length) {
        <li class="flex">
          @if (expandable()) {
            <button
              type="button"
              hlmBadge
              variant="secondary"
              [class]="counterClass + ' cursor-pointer hover:bg-secondary/80'"
              [hlmTooltip]="hiddenLabel()"
              (click)="expand.emit()"
            >
              <span aria-hidden="true">+{{ hidden().length }}</span>
              <span class="sr-only">Ver todos; además: {{ hiddenLabel() }}</span>
            </button>
          } @else {
            <span
              hlmBadge
              variant="secondary"
              tabindex="0"
              [class]="counterClass"
              [hlmTooltip]="hiddenLabel()"
            >
              <span aria-hidden="true">+{{ hidden().length }}</span>
              <span class="sr-only">y además: {{ hiddenLabel() }}</span>
            </span>
          }
        </li>
      }
    </ul>

    <ng-template #chip let-c let-compact="compact">
      @if (c.short && compact) {
        <span
          hlmBadge
          tabindex="0"
          [variant]="c.variant ?? 'secondary'"
          [class]="(c.class ?? '') + ' tabular-nums'"
          [hlmTooltip]="c.label"
        >
          @if (c.dot) {
            <span class="size-1.5 shrink-0 rounded-full" [class]="c.dot" aria-hidden="true"></span>
          }
          @if (c.icon) {
            <ng-icon [svg]="c.icon" aria-hidden="true" />
          }
          <span aria-hidden="true">{{ c.short }}</span>
          <span class="sr-only">{{ c.label }}</span>
        </span>
      } @else {
        <span hlmBadge [variant]="c.variant ?? 'secondary'" [class]="c.class ?? ''">
          @if (c.dot) {
            <span class="size-1.5 shrink-0 rounded-full" [class]="c.dot" aria-hidden="true"></span>
          }
          @if (c.icon) {
            <ng-icon [svg]="c.icon" aria-hidden="true" />
          }
          {{ c.label }}
        </span>
      }
    </ng-template>
  `,
})
export class OverflowChips {
  readonly chips = input.required<Chip[]>();
  /** Si el contador es un botón que avisa con `expand` (p. ej. para mostrarlos todos). */
  readonly expandable = input(false, { transform: booleanAttribute });
  readonly expand = output<void>();

  protected readonly counterClass =
    'min-w-5 rounded-full px-1.5 text-muted-foreground tabular-nums';

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly measure = viewChild.required<ElementRef<HTMLElement>>('measure');
  private readonly measureFull = viewChild.required<ElementRef<HTMLElement>>('measureFull');
  private readonly width = signal(0);
  private readonly fitting = signal(Infinity);
  /** Si los chips con texto corto lo muestran en lugar del completo. */
  protected readonly compact = signal(false);
  /** Ancho de todos los chips juntos, con el texto completo. */
  protected readonly natural = signal<number | undefined>(undefined);
  /** Ancho de todos los chips juntos, con el texto corto los que lo tienen. */
  protected readonly short = signal<number | undefined>(undefined);
  protected readonly counterWidth = signal(0);

  protected readonly shown = computed(() => this.chips().slice(0, this.fitting()));
  protected readonly hidden = computed(() => this.chips().slice(this.fitting()));
  protected readonly hiddenLabel = computed(() =>
    this.hidden()
      .map((c) => c.label)
      .join(', '),
  );

  constructor() {
    const observer = new ResizeObserver(() => this.width.set(this.host.clientWidth));
    observer.observe(this.host);
    inject(DestroyRef).onDestroy(() => observer.disconnect());

    afterRenderEffect(() => {
      this.chips();
      const items = Array.from(this.measureFull().nativeElement.children) as HTMLElement[];
      const counter = items.pop()!;
      const last = items[items.length - 1];
      this.natural.set(last ? last.offsetLeft + last.offsetWidth : 0);
      const shortItems = Array.from(this.measure().nativeElement.children) as HTMLElement[];
      shortItems.pop();
      const lastShort = shortItems[shortItems.length - 1];
      this.short.set(lastShort ? lastShort.offsetLeft + lastShort.offsetWidth : 0);
      this.counterWidth.set(counter.offsetWidth);

      const width = this.width();
      const full = this.fit(this.measureFull().nativeElement, width);
      const compact = this.fit(this.measure().nativeElement, width);
      this.compact.set(full < compact);
      this.fitting.set(Math.max(full, compact));
    });
  }

  /**
   * Cuántos chips de la capa `layer` caben en `width`, dejando sitio al
   * contador si no caben todos.
   */
  private fit(layer: HTMLElement, width: number): number {
    const items = Array.from(layer.children) as HTMLElement[];
    const counter = items.pop()!;
    const end = (i: number) => items[i].offsetLeft + items[i].offsetWidth;
    if (!items.length || end(items.length - 1) <= width) return items.length;
    const room = width - GAP - counter.offsetWidth;
    let n = 0;
    while (n < items.length && end(n) <= room) n++;
    return n;
  }
}
