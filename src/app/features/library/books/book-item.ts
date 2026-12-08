import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBarcode,
  lucideBookmark,
  lucideBrush,
  lucideBuilding2,
  lucideCalendar,
  lucideFileText,
  lucideFolder,
  lucideHammer,
  lucideHash,
  lucideLanguages,
  lucideLayers,
  lucideLibrary,
  lucideMapPin,
  lucidePencil,
  lucideRefreshCw,
  lucideUserPen,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { countryName } from '../../../shared/models';
import { plural } from '../../../shared/utils/plural';
import { CopiesBadge } from '../../../shared/ui/copies-badge';
import { hueText } from '../../../shared/ui/hues';
import { OverflowRow } from '../../../shared/ui/overflow-row';
import { catalogOf, volumeName, names, type BookListItem, type Contributor } from './book';
import type { CatalogFilters } from './filters/filter-panel';

/** Dato de la última fila. */
interface Spec {
  label: string;
  value: string;
  icon: string;
  iconOnly?: boolean;
  /** Tono de la paleta, el mismo que el dato tiene en la ficha; sin él, gris. */
  hue?: number;
}

/**
 * Tarjeta de la lista de libros, siempre de tres líneas; el título lleva a la
 * página del libro. Arriba el título (truncado si no cabe), los avisos, los
 * ejemplares y el catálogo; debajo, los colaboradores (uno por rol y cuántos
 * más hay) y demás datos con iconos y, tras una línea, la categoría, los datos
 * de la edición y las etiquetas. Lo que no cabe en cada línea se cuenta en un
 * `+n`; los avisos, con el icono de su estado y el número.
 */
@Component({
  selector: 'app-book-item',
  imports: [
    CopiesBadge,
    HlmBadgeImports,
    HlmItemImports,
    HlmTooltipImports,
    NgIcon,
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
      [class.border-primary]="selected()"
      [class.ring-1]="selected()"
      [class.ring-primary]="selected()"
    >
      <div hlmItemContent class="min-w-0 gap-3">
        <!--
          Solo el título se encoge. Los avisos van pegados a la derecha, antes de
          los ejemplares y el catálogo.
        -->
        <div class="flex min-w-0 items-center gap-1.5">
          @if (pickable()) {
            <!-- Elige la tarjeta en vez de ir a la página del libro (que aún no existe). -->
            <button
              type="button"
              class="min-w-0 truncate rounded-sm text-start text-base font-medium focus-ring hover:underline"
              [title]="b.title"
              [attr.aria-pressed]="selected()"
              (click)="picked.emit()"
            >
              {{ b.title }}
            </button>
          } @else {
            <a
              class="min-w-0 truncate rounded-sm text-base font-medium focus-ring hover:underline"
              [title]="b.title"
              [routerLink]="['/libros', b.id]"
            >
              {{ b.title }}
            </a>
          }
          @for (a of alerts(); track a.label; let first = $first) {
            <span
              hlmBadge
              variant="outline"
              class="tabular-nums"
              tabindex="0"
              [class]="a.border + ' ' + a.color"
              [class.ms-auto]="first"
              [hlmTooltip]="a.label"
            >
              <ng-icon [svg]="a.icon" aria-hidden="true" />
              <span aria-hidden="true">{{ a.count }}</span>
              <span class="sr-only">{{ a.label }}</span>
            </span>
          }
          @if (b.copies !== null) {
            <app-copies-badge [class.ms-auto]="!alerts().length" [count]="b.copies" />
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
          <!-- Algo más estrecha que la tarjeta: el +n sale antes de llegar al borde. -->
          <ul appOverflowRow class="me-10 gap-1.5">
            @for (s of specs(); track $index) {
              <li class="flex min-w-0">
                @if (s.iconOnly) {
                  <span
                    hlmBadge
                    variant="outline"
                    class="h-6 rounded-full px-2 font-normal"
                    tabindex="0"
                    [class]="tone(s.hue ?? 0)"
                    [attr.aria-label]="s.label + ': ' + s.value"
                    [hlmTooltip]="s.label + ': ' + s.value"
                  >
                    <ng-icon [svg]="s.icon" class="opacity-60" aria-hidden="true" />
                  </span>
                } @else {
                  <span
                    hlmBadge
                    variant="outline"
                    class="h-6 min-w-0 shrink rounded-full px-2.5 font-normal text-muted-foreground tabular-nums"
                    [title]="s.label"
                  >
                    <ng-icon [svg]="s.icon" class="opacity-60" aria-hidden="true" />
                    <span class="sr-only">{{ s.label }}:</span>
                    <span class="truncate text-muted-foreground">{{ s.value }}</span>
                  </span>
                }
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
  /**
   * Borde e icono de un tono de la paleta, sin su fondo y algo apagados (el borde,
   * del color del texto del chip, que el icono hereda),
   * y el texto con su color de siempre.
   */
  protected readonly tone = (i: number) => `${hueText(i)} border-current/25`;
  /** Filtro que pide al pulsar un autor, la editorial, la serie o la colección. */
  readonly filterBy = output<Partial<CatalogFilters>>();
  /** Si el título elige la tarjeta (`picked`) en vez de llevar a la página del libro. */
  readonly pickable = input(false);
  readonly selected = input(false);
  readonly picked = output<void>();

  protected readonly filterLink = 'rounded-sm hover:text-foreground hover:underline focus-ring';

  protected readonly icons = {
    author: lucideUserPen,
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

  /**
   * Abajo tras una línea: el ISBN al inicio, solo con el icono y «ISBN: número» en
   * el tooltip, la categoría, el año y el país; luego los descriptores y, al
   * final, las páginas. Lo que no cabe cae en el `+n`. Los chips, en gris; solo
   * el del ISBN, con el borde y el icono del tono que tiene en la ficha.
   */
  protected readonly specs = computed(() => {
    const b = this.book();
    const category = [b.category?.name, b.subcategory?.name].filter(Boolean).join(' › ');
    const specs: Spec[] = [
      { label: 'ISBN', icon: lucideBarcode, value: b.isbn ?? '', iconOnly: true, hue: 3 },
      { label: 'Categoría', icon: lucideFolder, value: category },
      { label: 'Año', icon: lucideCalendar, value: b.publicationYear?.toString() ?? '' },
      { label: 'País', icon: lucideMapPin, value: b.country ? countryName(b.country) : '' },
      ...b.tags.map((value) => ({ label: 'Descriptor', icon: lucideBookmark, value })),
      { label: 'Páginas', icon: lucideFileText, value: b.pageCount ? `${b.pageCount} págs.` : '' },
    ];
    return specs.filter((s) => s.value);
  });

  protected readonly writers = computed(() => names(this.book().writers));
  protected readonly series = computed(() => {
    const s = this.book().series;
    return s ? volumeName(s) : '';
  });
  /**
   * Avisos, junto al título: el icono del estado y el número, del color del estado; el
   * estado, en el tooltip. Sin los que están a 0.
   */
  protected readonly alerts = computed(() => {
    const b = this.book();
    return [
      {
        count: b.damagedCopies,
        label: plural(b.damagedCopies, 'dañado', 'dañados'),
        icon: lucideHammer,
        border: 'border-damaged/50 bg-damaged/5',
        color: 'text-damaged',
      },
      {
        count: b.outdatedLabels,
        label: plural(b.outdatedLabels, 'desactualizado', 'desactualizados'),
        icon: lucideRefreshCw,
        border: 'border-outdated/50 bg-outdated/5',
        color: 'text-outdated',
      },
    ].filter((a) => a.count);
  });
}
