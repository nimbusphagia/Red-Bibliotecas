import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBarcode,
  lucideBookCopy,
  lucideBrush,
  lucideBuilding2,
  lucideCalendar,
  lucideFileText,
  lucideFolder,
  lucideHash,
  lucideLanguages,
  lucideLayers,
  lucideLibrary,
  lucideMapPin,
  lucidePencil,
  lucideTag,
  lucideUserPen,
  lucideWrench,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { type Chip, OverflowChips } from '../../../shared/ui/overflow-chips';
import { OverflowRow } from '../../../shared/ui/overflow-row';
import { catalogOf, volumeName, names, type BookListItem } from './book';
import type { CatalogFilters } from './filters/filter-panel';

/**
 * Columnas de la fila, compartidas con la cabecera de la lista para que
 * alineen. Título y ejemplares siempre; según el ancho, colaboradores (con la
 * serie debajo) y editorial (con la colección debajo). La de ejemplares tiene
 * ancho fijo: cada fila es su propia rejilla y con uno automático no
 * alinearían.
 */
export const BOOK_COLUMNS = {
  row: 'grid items-center gap-4 grid-cols-[minmax(0,1fr)_6rem] @xl/main:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_6rem] @3xl/main:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)_6rem]',
  author: 'hidden @xl/main:flex',
  publisher: 'hidden @3xl/main:flex',
  copies: 'text-right tabular-nums',
} as const;

/**
 * Tarjeta de la lista de libros, siempre de tres líneas; el título lleva a la
 * página del libro. Arriba el título (truncado si no cabe), los ejemplares y
 * las etiquetas y los avisos; debajo, los colaboradores y demás datos con
 * iconos y, tras una línea, la categoría y los datos de la edición. Lo que no
 * cabe en cada línea se cuenta en un `+n`.
 */
@Component({
  selector: 'app-book-item',
  imports: [
    HlmBadgeImports,
    HlmItemImports,
    HlmTooltipImports,
    NgIcon,
    OverflowChips,
    OverflowRow,
    RouterLink,
  ],
  host: { class: 'contents' },
  template: `
    @let b = book();
    <div
      hlmItem
      variant="outline"
      class="relative items-stretch rounded-xs border-foreground/15 bg-card p-5"
    >
      <div hlmItemContent class="min-w-0 gap-4">
        <!-- El título se encoge a la par que los chips; el de ejemplares no. -->
        <div class="flex min-w-0 items-center gap-1.5">
          <a
            class="min-w-0 truncate rounded-sm text-base leading-snug font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
            [title]="b.title"
            [routerLink]="['/libros', b.id]"
          >
            {{ b.title }}
          </a>
          @if (b.copies !== null) {
            <span
              hlmBadge
              variant="outline"
              class="tabular-nums"
              tabindex="0"
              [hlmTooltip]="copiesLabel()"
            >
              <ng-icon [svg]="icons.copies" aria-hidden="true" />
              <span aria-hidden="true">{{ b.copies }}</span>
              <span class="sr-only">{{ copiesLabel() }}</span>
            </span>
          }
          @if (chips().length) {
            <app-overflow-chips [chips]="chips()" />
          }
        </div>

        <ul appOverflowRow class="gap-x-5 text-sm text-muted-foreground">
          @if (b.writers.length) {
            <li class="flex max-w-full min-w-0 items-center gap-1.5" [title]="writers()">
              <ng-icon [svg]="icons.author" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">Autores:</span>
              <span class="truncate">
                @for (c of b.writers; track c.id) {
                  <button
                    type="button"
                    [class]="filterLink"
                    [attr.aria-label]="'Filtrar por ' + c.name"
                    (click)="
                      filterBy.emit({ author: { id: c.id, label: c.name }, series: undefined })
                    "
                  >
                    {{ c.name }}</button>{{ $last ? '' : ', ' }}
                }
              </span>
            </li>
          }
          @if (b.publisherName) {
            <li class="flex max-w-full min-w-0 items-center gap-1.5">
              <ng-icon [svg]="icons.publisher" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">Editorial:</span>
              <span class="truncate">{{ b.publisherName }}</span>
            </li>
          }
          @if (b.series; as s) {
            <li class="flex max-w-full min-w-0 items-center gap-1.5">
              <ng-icon [svg]="icons.series" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">Serie:</span>
              <button
                type="button"
                [class]="filterLink + ' truncate'"
                [attr.aria-label]="'Filtrar por la serie ' + s.name"
                (click)="filterBy.emit({ series: { id: s.id, label: s.name } })"
              >
                {{ series() }}
              </button>
            </li>
          }
          @if (b.collection; as c) {
            <li class="flex max-w-full min-w-0 items-center gap-1.5">
              <ng-icon [svg]="icons.collection" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">Colección:</span>
              <button
                type="button"
                [class]="filterLink + ' truncate'"
                [attr.aria-label]="'Filtrar por la colección ' + c.name"
                (click)="filterBy.emit({ collection: { id: c.id, label: c.name } })"
              >
                {{ c.name }}
              </button>
            </li>
          }
          @for (f of facts(); track f.label) {
            <li class="flex max-w-full min-w-0 items-center gap-1.5" [title]="f.label">
              <ng-icon [svg]="f.icon" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">{{ f.label }}:</span>
              <span class="truncate">{{ f.value }}</span>
            </li>
          }
        </ul>

        <div class="mt-auto border-t pt-4">
          <ul appOverflowRow class="gap-2">
            @let catalog = catalogOf(b.shared);
            <li class="flex shrink-0">
              <span
                hlmBadge
                variant="outline"
                class="h-7 rounded-full px-2 text-muted-foreground"
                tabindex="0"
                [attr.aria-label]="catalog.label"
                [hlmTooltip]="catalog.label"
              >
                <ng-icon [svg]="catalog.icon" aria-hidden="true" />
              </span>
            </li>
            @for (s of specs(); track s.label) {
              <li class="flex min-w-0">
                <span
                  hlmBadge
                  variant="outline"
                  class="h-7 min-w-0 shrink rounded-full px-3 font-normal text-muted-foreground tabular-nums"
                  [title]="s.label"
                >
                  <ng-icon [svg]="s.icon" aria-hidden="true" />
                  <span class="sr-only">{{ s.label }}:</span>
                  <span class="truncate">{{ s.value }}</span>
                </span>
              </li>
            }
          </ul>
        </div>
      </div>
    </div>
  `,
})
export class BookItem {
  readonly book = input.required<BookListItem>();
  protected readonly catalogOf = catalogOf;
  /** Filtro que pide al pulsar un autor, la serie o la colección. */
  readonly filterBy = output<Partial<CatalogFilters>>();

  protected readonly filterLink =
    'rounded-sm outline-none hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50';

  protected readonly icons = {
    author: lucideUserPen,
    copies: lucideBookCopy,
    publisher: lucideBuilding2,
    series: lucideLibrary,
    collection: lucideLayers,
  };

  /**
   * Datos de la ficha junto a los de la lista, sin los vacíos: el resto de
   * colaboradores por rol y el Dewey.
   */
  protected readonly facts = computed(() => {
    const b = this.book();
    return [
      { label: 'Ilustración', icon: lucideBrush, value: names(b.illustrators) },
      { label: 'Traducción', icon: lucideLanguages, value: names(b.translators) },
      { label: 'Edición', icon: lucidePencil, value: names(b.editors) },
      { label: 'Dewey', icon: lucideHash, value: b.deweyNumber ? `Dewey ${b.deweyNumber}` : '' },
    ].filter((f) => f.value);
  });

  /** Abajo tras una línea: la categoría y los datos de la edición. */
  protected readonly specs = computed(() => {
    const b = this.book();
    const category = [b.category, b.subcategory].filter(Boolean).join(' › ');
    return [
      { label: 'Categoría', icon: lucideFolder, value: category },
      { label: 'ISBN', icon: lucideBarcode, value: b.isbn ?? '' },
      { label: 'Año', icon: lucideCalendar, value: b.publicationYear?.toString() ?? '' },
      { label: 'País', icon: lucideMapPin, value: b.country ?? '' },
      { label: 'Páginas', icon: lucideFileText, value: b.pageCount ? `${b.pageCount} págs.` : '' },
    ].filter((s) => s.value);
  });

  protected readonly copiesLabel = computed(() => {
    const n = this.book().copies ?? 0;
    return n === 1 ? '1 ejemplar' : `${n} ejemplares`;
  });

  protected readonly writers = computed(() => names(this.book().writers));
  protected readonly series = computed(() => {
    const s = this.book().series;
    return s ? volumeName(s) : '';
  });
  /** Junto al título: primero los avisos y después las etiquetas. */
  protected readonly chips = computed(() => {
    const b = this.book();
    const chips: Chip[] = [];
    if (b.damagedCopies) {
      chips.push({
        label: b.damagedCopies === 1 ? '1 dañado' : `${b.damagedCopies} dañados`,
        short: `${b.damagedCopies}`,
        variant: 'outline',
        class: 'text-destructive',
        icon: lucideWrench,
      });
    }
    if (b.outdatedLabels) {
      chips.push({
        label: b.outdatedLabels === 1 ? '1 desactualizado' : `${b.outdatedLabels} desactualizados`,
        short: `${b.outdatedLabels}`,
        variant: 'outline',
        icon: lucideTag,
        class: 'text-amber-700 dark:text-amber-500',
      });
    }
    const tag = {
      variant: 'outline',
      class: 'border-indigo-600/20 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    } as const;
    return [...chips, ...b.tags.map((label) => ({ label, ...tag }))];
  });
}
