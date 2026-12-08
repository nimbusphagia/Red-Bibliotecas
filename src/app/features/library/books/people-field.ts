import {
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

/**
 * Nombre y valor de un dato con varias personas (escritores, ilustradores…),
 * en una línea: los nombres que caben enteros, separados por comas, y junto al
 * nombre del dato, con más de uno, cuántos son en un badge, que lista en un
 * tooltip los que no se ven. Cada nombre a la vista se puede pulsar (`picked`), salvo sin `linked`. Si no cabe ni el primero, se corta con «…». Para saber cuántos
 * caben los pinta en una capa invisible y la mide cada vez que cambia el ancho
 * o los nombres.
 *
 * Va en un `<div>` dentro de un `<dl>`: `<div appPeopleField label="…" [names]="…">`.
 */
@Component({
  // Un <div> y no un elemento propio: dentro de un <dl> solo valen <div>, <dt> y <dd>.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'div[appPeopleField]',
  imports: [HlmBadgeImports, HlmTooltipImports],
  host: { class: 'relative min-w-0 flex-1 text-sm' },
  template: `
    <div
      #measure
      aria-hidden="true"
      class="pointer-events-none invisible absolute top-0 left-0 whitespace-nowrap"
    >
      @for (name of names(); track $index) {
        <span>{{ $index ? ', ' : '' }}{{ name }}</span>
      }
    </div>

    <dt class="flex items-center gap-1.5 text-xs text-muted-foreground">
      {{ label() }}
      @if (names().length > 1) {
        @if (hidden().length) {
          <span
            hlmBadge
            variant="outline"
            tabindex="0"
            class="px-1.5 font-normal text-muted-foreground tabular-nums"
            [hlmTooltip]="hiddenLabel()"
          >
            <span aria-hidden="true">{{ names().length }}</span>
            <span class="sr-only">{{ names().length }}, y además: {{ hiddenLabel() }}</span>
          </span>
        } @else {
          <span
            hlmBadge
            variant="outline"
            class="px-1.5 font-normal text-muted-foreground tabular-nums"
            >{{ names().length }}</span
          >
        }
      }
    </dt>
    <dd #value class="truncate" [class.text-muted-foreground]="!names().length" [title]="all()">
      @if (names().length) {
        @for (name of shown(); track $index) {
          <span [textContent]="$index ? ', ' : ''"></span>
          @if (!linked()) {
            {{ name }}
          } @else {
            <button
              type="button"
              class="max-w-full truncate rounded-sm align-bottom focus-ring hover:underline"
              [attr.aria-label]="'Ver los libros de ' + name"
              (click)="picked.emit($index)"
            >
              {{ name }}
            </button>
          }
        }
      } @else {
        ---
      }
    </dd>
  `,
})
export class PeopleField {
  readonly label = input.required<string>();
  readonly names = input.required<string[]>();
  /** Sin él, los nombres son solo texto. */
  readonly linked = input(true);
  /** Al pulsar un nombre, su posición en `names`. */
  readonly picked = output<number>();

  private readonly measure = viewChild.required<ElementRef<HTMLElement>>('measure');
  private readonly value = viewChild.required<ElementRef<HTMLElement>>('value');
  private readonly width = signal(0);
  private readonly fitting = signal(Infinity);

  protected readonly shown = computed(() => this.names().slice(0, this.fitting()));
  protected readonly hidden = computed(() => this.names().slice(this.fitting()));
  protected readonly hiddenLabel = computed(() => this.hidden().join(', '));
  protected readonly all = computed(() => this.names().join(', '));

  constructor() {
    const observer = new ResizeObserver(() =>
      this.width.set(this.value().nativeElement.clientWidth),
    );
    afterRenderEffect(() => observer.observe(this.value().nativeElement));
    inject(DestroyRef).onDestroy(() => observer.disconnect());

    afterRenderEffect(() => {
      this.names();
      const width = this.width();
      const items = Array.from(this.measure().nativeElement.children) as HTMLElement[];
      const end = (i: number) => items[i].offsetLeft + items[i].offsetWidth;
      if (!items.length || end(items.length - 1) <= width) {
        this.fitting.set(items.length);
        return;
      }
      // Siempre al menos uno, aunque se corte.
      let n = 1;
      while (n < items.length - 1 && end(n) <= width) n++;
      this.fitting.set(n);
    });
  }
}
