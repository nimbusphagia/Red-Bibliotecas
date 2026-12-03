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
  lucideUserPen,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { type Chip, OverflowChips } from '../../../shared/ui/overflow-chips';
import { OverflowRow } from '../../../shared/ui/overflow-row';
import { catalogOf, volumeName, names, type BookListItem, type Contributor } from './book';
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
 * página del libro. Arriba el título (truncado si no cabe), los avisos, los
 * ejemplares y el catálogo; debajo, los colaboradores (uno por rol y cuántos
 * más hay) y demás datos con iconos y, tras una línea, la categoría, los datos
 * de la edición y las etiquetas. Lo que no cabe en cada línea se cuenta en un
 * `+n`.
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
      class="relative items-stretch rounded-sm border-foreground/15 bg-card p-4"
    >
      <div hlmItemContent class="min-w-0 gap-3">
        <!--
          El título se encoge a la par que los avisos; los ejemplares y el catálogo
          no. Los avisos van pegados a la derecha, antes de los ejemplares y
          el catálogo: si al compactarse les sobra sitio, queda entre ellos y el título.
        -->
        <div class="flex min-w-0 items-center gap-1.5">
          <a
            class="min-w-0 truncate rounded-sm text-sm font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
            [title]="b.title"
            [routerLink]="['/libros', b.id]"
          >
            {{ b.title }}
          </a>
          @if (alerts().length) {
            <app-overflow-chips class="ms-auto justify-end" [chips]="alerts()" />
          }
          @if (b.copies !== null) {
            <span
              hlmBadge
              variant="outline"
              class="text-muted-foreground tabular-nums"
              tabindex="0"
              [class.ms-auto]="!alerts().length"
              [hlmTooltip]="copiesLabel()"
            >
              <ng-icon [svg]="icons.copies" aria-hidden="true" />
              <span aria-hidden="true">{{ b.copies }}</span>
              <span class="sr-only">{{ copiesLabel() }}</span>
            </span>
          }
          @let catalog = catalogOf(b.shared);
          <span
            hlmBadge
            variant="outline"
            class="text-muted-foreground"
            tabindex="0"
            [class.ms-auto]="!alerts().length && b.copies === null"
            [attr.aria-label]="catalog.label"
            [hlmTooltip]="catalog.label"
          >
            <ng-icon [svg]="catalog.icon" aria-hidden="true" />
          </span>
        </div>

        <ul appOverflowRow class="gap-x-4 text-xs text-muted-foreground">
          @if (b.writers.length) {
            <li class="flex max-w-full min-w-0 items-center gap-1.5" [title]="writers()">
              <ng-icon [svg]="icons.author" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">Autores:</span>
              @let w = b.writers[0];
              <button
                type="button"
                [class]="filterLink + ' truncate'"
                [attr.aria-label]="'Filtrar por ' + w.name"
                (click)="filterBy.emit({ author: { id: w.id, label: w.name }, series: undefined })"
              >
                {{ w.name }}
              </button>
            </li>
          }
          @if (b.publisher; as p) {
            <li class="flex max-w-full min-w-0 items-center gap-1.5">
              <ng-icon [svg]="icons.publisher" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">Editorial:</span>
              <button
                type="button"
                [class]="filterLink + ' truncate'"
                [attr.aria-label]="'Filtrar por la editorial ' + p.name"
                (click)="
                  filterBy.emit({ publisher: { id: p.id, label: p.name }, collection: undefined })
                "
              >
                {{ p.name }}
              </button>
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
            <li
              class="flex max-w-full min-w-0 items-center gap-1.5"
              [title]="f.more ? f.label + ': ' + f.all : f.label"
            >
              <ng-icon [svg]="f.icon" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">{{ f.label }}:</span>
              <span class="truncate">{{ f.value }}</span>
              @if (f.more) {
                <span class="shrink-0" aria-hidden="true">+{{ f.more }}</span>
                <span class="sr-only">y {{ f.more }} más</span>
              }
            </li>
          }
        </ul>

        <div class="mt-auto border-t pt-3">
          <ul appOverflowRow class="gap-1.5">
            @for (s of specs(); track s.label) {
              <li class="flex min-w-0">
                <span
                  hlmBadge
                  variant="outline"
                  class="h-6 min-w-0 shrink rounded-full px-2.5 font-normal text-muted-foreground tabular-nums"
                  [title]="s.label"
                >
                  <ng-icon [svg]="s.icon" aria-hidden="true" />
                  <span class="sr-only">{{ s.label }}:</span>
                  <span class="truncate">{{ s.value }}</span>
                </span>
              </li>
            }
            @for (tag of b.tags; track tag) {
              <li class="flex min-w-0">
                <span
                  hlmBadge
                  variant="outline"
                  class="h-6 min-w-0 shrink rounded-full px-2.5 font-normal text-muted-foreground"
                  [title]="tag"
                >
                  <span class="truncate">{{ tag }}</span>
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
  /** Filtro que pide al pulsar un autor, la editorial, la serie o la colección. */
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
   * colaboradores por rol, solo el primero y cuántos más hay (todos en `all`), y
   * el Dewey.
   */
  protected readonly facts = computed(() => {
    const b = this.book();
    const role = (label: string, icon: string, list: Contributor[]) => ({
      label,
      icon,
      value: list[0]?.name ?? '',
      more: Math.max(list.length - 1, 0),
      all: names(list),
    });
    const dewey = b.deweyNumber ? `Dewey ${b.deweyNumber}` : '';
    return [
      role('Ilustración', lucideBrush, b.illustrators),
      role('Traducción', lucideLanguages, b.translators),
      role('Edición', lucidePencil, b.editors),
      { label: 'Dewey', icon: lucideHash, value: dewey, more: 0, all: dewey },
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
  /** Avisos, junto al título. */
  protected readonly alerts = computed(() => {
    const b = this.book();
    const chips: Chip[] = [];
    if (b.damagedCopies) {
      chips.push({
        label: b.damagedCopies === 1 ? '1 dañado' : `${b.damagedCopies} dañados`,
        short: `${b.damagedCopies}`,
        variant: 'outline',
        class: 'gap-1.5 border-damaged/50 text-muted-foreground',
        dot: 'bg-damaged',
      });
    }
    if (b.outdatedLabels) {
      chips.push({
        label: b.outdatedLabels === 1 ? '1 desactualizado' : `${b.outdatedLabels} desactualizados`,
        short: `${b.outdatedLabels}`,
        variant: 'outline',
        class: 'gap-1.5 border-outdated/50 text-muted-foreground',
        dot: 'bg-outdated',
      });
    }
    return chips;
  });
}
