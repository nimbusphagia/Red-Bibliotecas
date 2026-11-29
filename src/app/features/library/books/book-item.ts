import { Component, computed, inject, input, output, resource } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBarcode,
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
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { volumeName, type BookListItem } from './book';
import { BookService } from './book.service';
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

/** «1 ejemplar dañado», «3 ejemplares dañados»... */
const copies = (n: number, one: string, many = one) =>
  n === 1 ? `1 ejemplar ${one}` : `${n} ejemplares ${many}`;

/**
 * Fila de la lista de libros con todos sus datos; pulsar el título la
 * selecciona. Arriba el título con las etiquetas y los avisos; debajo, los
 * colaboradores y demás datos con iconos, la descripción y, tras una línea, los
 * datos de la edición.
 */
@Component({
  selector: 'app-book-item',
  imports: [HlmBadgeImports, HlmButtonImports, HlmItemImports, HlmSkeletonImports, NgIcon],
  host: { class: 'contents' },
  template: `
    @let b = book();
    @let d = detail.value();
    <!-- Solo el título selecciona el libro. -->
    <div hlmItem class="relative rounded-none px-4 py-4" [class.bg-muted!]="selected()">
      <div hlmItemContent class="min-w-0 gap-3">
        <div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
          <button
            hlmItemTitle
            type="button"
            class="flex w-auto min-w-0 gap-1 rounded-sm text-start text-base font-semibold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
            [attr.aria-pressed]="selected()"
            (click)="choose.emit()"
          >
            <span class="truncate">{{ b.title }}</span>
            <!-- Fuera del recorte para que el título largo no lo oculte. -->
            @if (b.copies !== null) {
              <span class="shrink-0 tabular-nums">
                <span aria-hidden="true">({{ b.copies }})</span>
                <span class="sr-only">, {{ copiesLabel() }}</span>
              </span>
            }
          </button>
          @for (t of d?.tags; track t) {
            <span hlmBadge variant="secondary">{{ t }}</span>
          }
          @if (b.damagedCopies) {
            <span hlmBadge variant="destructive">
              <ng-icon [svg]="icons.damaged" aria-hidden="true" />
              {{ damaged() }}
            </span>
          }
          @if (b.outdatedLabels) {
            <span
              hlmBadge
              variant="outline"
              class="border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-500"
            >
              <ng-icon [svg]="icons.outdated" aria-hidden="true" />
              {{ outdated() }}
            </span>
          }
        </div>

        <ul class="flex min-w-0 flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
          @if (b.contributors.length) {
            <!-- Los que no vienen en la lista se cuentan aparte para que el recorte no los oculte. -->
            <li class="flex max-w-full min-w-0 items-center gap-1.5" [title]="contributors()">
              <ng-icon [svg]="icons.author" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">Autores:</span>
              <span class="truncate">
                @for (c of b.contributors; track c.id) {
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
              @if (hiddenContributors()) {
                <span class="shrink-0">+{{ hiddenContributors() }}</span>
              }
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
          @if (detail.isLoading()) {
            <li class="flex items-center gap-5" role="status" aria-label="Cargando detalles">
              <div hlmSkeleton class="h-4 w-20"></div>
              <div hlmSkeleton class="h-4 w-24"></div>
              <div hlmSkeleton class="h-4 w-16"></div>
            </li>
          }
        </ul>

        @if (detail.error()) {
          <div role="alert" class="flex items-center gap-3 text-sm text-muted-foreground">
            No se pudieron cargar los detalles
            <button hlmBtn type="button" variant="outline" size="sm" (click)="detail.reload()">
              Reintentar
            </button>
          </div>
        } @else if (d?.description) {
          <p class="line-clamp-2 text-sm text-muted-foreground" [title]="d!.description">
            {{ d!.description }}
          </p>
        }
        @if (specs().length) {
          <ul class="flex flex-wrap gap-2 border-t pt-3">
            @for (s of specs(); track s.label) {
              <li>
                <span
                  hlmBadge
                  variant="outline"
                  class="h-7 rounded-full px-3 font-normal tabular-nums"
                  [title]="s.label"
                >
                  <ng-icon [svg]="s.icon" aria-hidden="true" />
                  <span class="sr-only">{{ s.label }}:</span>
                  {{ s.value }}
                </span>
              </li>
            }
          </ul>
        }
      </div>
    </div>
  `,
})
export class BookItem {
  private readonly service = inject(BookService);

  readonly book = input.required<BookListItem>();
  readonly selected = input(false);
  readonly choose = output();
  /** Filtro que pide al pulsar un autor, la serie o la colección. */
  readonly filterBy = output<Partial<CatalogFilters>>();

  /**
   * TEMPORAL: la lista no trae la ficha completa, así que cada fila pide la
   * suya para probar el diseño. Hay que sustituirlo por campos en el resumen de
   * SpringLMS.
   */
  protected readonly detail = resource({
    params: () => this.book().id,
    loader: ({ params }) => this.service.detail(params),
  });

  protected readonly filterLink =
    'rounded-sm outline-none hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50';

  protected readonly icons = {
    damaged: lucideWrench,
    outdated: lucideTag,
    author: lucideUserPen,
    publisher: lucideBuilding2,
    series: lucideLibrary,
    collection: lucideLayers,
  };

  /**
   * Datos de la ficha junto a los de la lista, sin los vacíos: el resto de
   * colaboradores por rol, la categoría y el Dewey.
   */
  protected readonly facts = computed(() => {
    const d = this.detail.value();
    if (!d) return [];
    const category = [d.category, d.subcategory].filter(Boolean).join(' › ');
    return [
      { label: 'Ilustración', icon: lucideBrush, value: d.illustrators.join(', ') },
      { label: 'Traducción', icon: lucideLanguages, value: d.translators.join(', ') },
      { label: 'Edición', icon: lucidePencil, value: d.editors.join(', ') },
      { label: 'Categoría', icon: lucideFolder, value: category },
      { label: 'Dewey', icon: lucideHash, value: d.deweyNumber ? `Dewey ${d.deweyNumber}` : '' },
    ].filter((f) => f.value);
  });

  /** Datos de la edición, abajo tras una línea. El ISBN viene ya en la lista. */
  protected readonly specs = computed(() => {
    const d = this.detail.value();
    return [
      { label: 'ISBN', icon: lucideBarcode, value: this.book().isbn ?? '' },
      { label: 'Año', icon: lucideCalendar, value: d?.publicationYear?.toString() ?? '' },
      { label: 'País', icon: lucideMapPin, value: d?.country ?? '' },
      { label: 'Páginas', icon: lucideFileText, value: d?.pageCount ? `${d.pageCount} págs.` : '' },
    ].filter((s) => s.value);
  });

  protected readonly copiesLabel = computed(() => {
    const n = this.book().copies ?? 0;
    return n === 1 ? '1 ejemplar' : `${n} ejemplares`;
  });

  protected readonly contributors = computed(() =>
    this.book()
      .contributors.map((c) => c.name)
      .join(', '),
  );
  protected readonly hiddenContributors = computed(
    () => this.book().contributorCount - this.book().contributors.length,
  );
  protected readonly series = computed(() => {
    const s = this.book().series;
    return s ? volumeName(s) : '';
  });
  protected readonly damaged = computed(() =>
    copies(this.book().damagedCopies, 'dañado', 'dañados'),
  );
  protected readonly outdated = computed(() => {
    const n = this.book().outdatedLabels;
    return n === 1 ? '1 tejuelo desactualizado' : `${n} tejuelos desactualizados`;
  });
}
