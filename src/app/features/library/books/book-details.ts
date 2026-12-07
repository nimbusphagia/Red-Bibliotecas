import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports, HlmDialogService } from '@spartan-ng/helm/dialog';
import {
  lucideBarcode,
  lucideBookOpen,
  lucideBuilding2,
  lucideCalendar,
  lucideFolder,
  lucideFolderTree,
  lucideGlobe,
  lucideHash,
  lucideLanguages,
  lucideLayers,
  lucideLibrary,
  lucideArrowUpRight,
  lucideNotebookPen,
  lucidePalette,
  lucidePenLine,
} from '@ng-icons/lucide';
import { volumeName, names, type BookListItem, type Contributor } from './book';
import { hue } from '../../../shared/ui/hues';
import { PeopleField } from './people-field';
import type { CatalogFilters } from './filters/filter-panel';
import { countryName, type Option } from '../../../shared/models';

interface Field {
  label: string;
  value: string;
  icon: string;
  /** Si son personas, sus nombres: en la tarjeta, los que caben y cuántos faltan (ver `PeopleField`). */
  names?: string[];
  /**
   * Si se puede filtrar por él, los filtros de la lista de libros que abre al
   * pulsarlo: uno por persona, en el orden de `names`, o uno solo.
   */
  filters?: Partial<CatalogFilters>[];
}

/** Un tipo de colaborador, en singular o plural según cuántos haya. */
const people = (list: Contributor[], one: string, many: string, icon: string): Field => ({
  label: list.length > 1 ? many : one,
  value: names(list),
  icon,
  names: list.map((p) => p.name),
  filters: list.map((p) => ({ author: { id: p.id, label: p.name } })),
});

/** Un dato del libro como opción de un filtro. */
const option = (n: { id: number; name: string }): Option => ({ id: n.id, label: n.name });

/** El filtro de un solo valor, si lo hay. */
const only = (filter: Partial<CatalogFilters> | null | undefined) =>
  filter ? [filter] : undefined;

interface Group {
  title: string;
  fields: Field[];
  /** Sus datos van por columnas, de 5 en 5; si no, por filas. */
  fill: boolean;
  /** Los valores se cortan en una línea y se ven enteros en un diálogo. */
  truncate: boolean;
}

/**
 * Dos columnas del mismo ancho. Por filas o, en la de detalles, siempre en
 * 5 filas, de arriba abajo: la izquierda se llena y lo demás pasa a la de al lado.
 */
const BY_ROWS = 'grid @md/main:grid-cols-2';
const BY_COLUMNS = 'grid grid-flow-col grid-cols-2 grid-rows-5';

/** Un valor que se puede pulsar para ver sus libros, como en la lista. */
const LINK = 'max-w-full rounded-sm text-start align-bottom hover:underline focus-ring';

/** Abre la lista de libros con esos filtros, que le llegan en el estado de la navegación. */
const browse = (router: Router) => (filters: Partial<CatalogFilters> | undefined) => {
  if (filters) void router.navigate(['/libros'], { state: { filters } });
};

/** Campos de la ficha por tarjetas; salen todos, aunque estén vacíos. */
const groups = (b: BookListItem): Group[] => [
  {
    title: 'Detalles',
    fill: true,
    truncate: true,
    fields: [
      people(b.writers, 'Escritor', 'Escritores', lucidePenLine),
      people(b.illustrators, 'Ilustrador', 'Ilustradores', lucidePalette),
      people(b.translators, 'Traductor', 'Traductores', lucideLanguages),
      people(b.editors, 'Editor', 'Editores', lucideNotebookPen),
      {
        label: 'Editorial',
        value: b.publisher?.name ?? '',
        icon: lucideBuilding2,
        filters: only(b.publisher && { publisher: option(b.publisher) }),
      },
      {
        label: 'Colección',
        value: b.collection ? volumeName(b.collection) : '',
        icon: lucideLibrary,
        filters: only(b.collection && { collection: option(b.collection) }),
      },
      {
        label: 'Serie',
        value: b.series ? volumeName(b.series) : '',
        icon: lucideLayers,
        filters: only(b.series && { series: option(b.series) }),
      },
      { label: 'Año', value: b.publicationYear?.toString() ?? '', icon: lucideCalendar },
      { label: 'País', value: b.country ? countryName(b.country) : '', icon: lucideGlobe },
      { label: 'Páginas', value: b.pageCount?.toString() ?? '', icon: lucideBookOpen },
    ],
  },
  {
    title: 'Clasificación',
    fill: false,
    truncate: false,
    fields: [
      {
        label: 'Categoría',
        value: b.category?.name ?? '',
        icon: lucideFolder,
        filters: only(b.category && { category: option(b.category) }),
      },
      {
        label: 'Subcategoría',
        value: b.subcategory?.name ?? '',
        icon: lucideFolderTree,
        // Sin su categoría, la lista no filtra por ella.
        filters: only(
          b.category &&
            b.subcategory && { category: option(b.category), subcategory: option(b.subcategory) },
        ),
      },
      { label: 'Dewey', value: b.deweyNumber ?? '', icon: lucideHash },
      { label: 'ISBN', value: b.isbn ?? '', icon: lucideBarcode },
    ],
  },
];

/**
 * Ficha del libro, junto a los ejemplares en su página: detalles y, debajo,
 * clasificación, cada una en un recuadro discontinuo como el de los
 * descriptores, con sus datos en dos columnas del mismo ancho (ver
 * `BY_COLUMNS`). Cada dato lleva su icono, el nombre encima y el valor debajo.
 * Sale todo aunque esté vacío, con «---». En los detalles los valores se
 * cortan en una línea; el botón de la cabecera los abre enteros en un diálogo.
 */
@Component({
  selector: 'app-book-details',
  imports: [HlmButtonImports, NgIcon, PeopleField],
  // Con su alto: los descriptores ocupan lo que queda.
  host: { class: 'flex shrink-0 flex-col gap-5' },
  template: `
    @for (g of groups(); track g.title; let i = $index) {
      <section
        class="flex shrink-0 flex-col rounded-sm border border-dashed border-foreground/25"
        [attr.aria-labelledby]="'details-' + i"
      >
        <div class="flex h-11 shrink-0 items-center justify-between gap-4 px-4">
          <h2 class="text-sm font-medium text-muted-foreground" [id]="'details-' + i">
            {{ g.title }}
          </h2>
          @if (g.truncate) {
            <button
              hlmBtn
              type="button"
              variant="ghost"
              size="icon-sm"
              class="size-7 text-muted-foreground"
              aria-label="Ver completos"
              title="Ver completos"
              (click)="open(g)"
            >
              <ng-icon [svg]="icons.expand" />
            </button>
          }
        </div>
        <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
        <dl class="gap-x-6 px-4 pt-3" [class]="g.fill ? byColumns : byRows">
          @for (f of g.fields; track f.label; let j = $index) {
            <div class="mb-3 flex min-w-0 items-center gap-2.5">
              <span
                class="flex size-8 shrink-0 items-center justify-center rounded-full border"
                [class]="f.value ? hue(j) : 'text-muted-foreground'"
                aria-hidden="true"
              >
                <ng-icon [svg]="f.icon" />
              </span>
              @if (g.truncate && f.names) {
                <div
                  appPeopleField
                  [label]="f.label"
                  [names]="f.names"
                  [linked]="linked()"
                  (picked)="browse(f.filters?.[$event])"
                ></div>
              } @else {
                <div class="min-w-0 text-sm">
                  <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
                  <dd
                    [class]="g.truncate ? 'truncate' : 'break-words'"
                    [class.text-muted-foreground]="!f.value"
                    [attr.title]="g.truncate && f.value ? f.value : null"
                  >
                    @if (f.filters?.[0]; as filter) {
                      <button
                        type="button"
                        [class]="link"
                        [class.truncate]="g.truncate"
                        [attr.aria-label]="
                          'Ver los libros con ' + f.label.toLowerCase() + ' ' + f.value
                        "
                        (click)="browse(filter)"
                      >
                        {{ f.value }}
                      </button>
                    } @else {
                      {{ f.value || '---' }}
                    }
                  </dd>
                </div>
              }
            </div>
          }
        </dl>
      </section>
    }
  `,
})
export class BookDetails {
  readonly book = input.required<BookListItem>();
  /**
   * Sin él, los valores son solo texto, no llevan a la lista de libros (p. ej.
   * en la vista previa del alta, para no dejarla sin querer).
   */
  readonly linked = input(true);

  protected readonly groups = computed(() => {
    const all = groups(this.book());
    if (this.linked()) return all;
    return all.map((g) => ({ ...g, fields: g.fields.map((f) => ({ ...f, filters: undefined })) }));
  });
  protected readonly byColumns = BY_COLUMNS;
  protected readonly byRows = BY_ROWS;
  /**
   * El icono de cada dato con valor, de un tono de la paleta (en los detalles,
   * el mismo que en el diálogo).
   */
  protected readonly hue = hue;
  protected readonly icons = { expand: lucideArrowUpRight };
  protected readonly link = LINK;
  protected readonly browse = browse(inject(Router));
  private readonly dialog = inject(HlmDialogService);

  /**
   * Abre los datos de la tarjeta, enteros, en un diálogo: angosto, pero crece
   * con los valores largos hasta un tope, y ahí los parte en líneas.
   */
  protected open(group: Group) {
    this.dialog.open(DetailsDialog, {
      closeLabel: 'Cerrar',
      contentClass: `sm:w-fit sm:min-w-md sm:max-w-2xl p-5 pt-4 ${DIALOG_BG}`,
      context: group,
    });
  }
}

/** El fondo del diálogo: el de las tarjetas con algo del azul primario, menos gris. */
const DIALOG_BG = 'bg-[color-mix(in_oklab,var(--card),var(--primary)_10%)]';

/** Los datos de una tarjeta de la ficha, sin cortar; el icono de cada uno, de un color. */
@Component({
  selector: 'app-details-dialog',
  imports: [HlmDialogImports, NgIcon],
  // El título separado de los datos por una línea, como en las tarjetas.
  host: { class: 'flex flex-col gap-3' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">{{ group.title }}</h2>
    </div>
    <div class="h-px bg-border" aria-hidden="true"></div>
    <dl class="grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
      @for (f of group.fields; track f.label; let i = $index) {
        <div class="flex min-w-0 items-start gap-3">
          <span
            class="flex size-8 shrink-0 items-center justify-center rounded-full border"
            [class]="f.value ? hue(i) : 'text-muted-foreground'"
            aria-hidden="true"
          >
            <ng-icon [svg]="f.icon" />
          </span>
          <div class="flex min-w-0 flex-col gap-0.5 text-sm">
            <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
            <dd class="leading-snug break-words" [class.text-muted-foreground]="!f.value">
              @if (f.filters?.length) {
                @for (filter of f.filters; track $index) {
                  @let name = f.names ? f.names[$index] : f.value;
                  <span [textContent]="$index ? ', ' : ''"></span>
                  <button
                    type="button"
                    [class]="link"
                    [attr.aria-label]="'Ver los libros de ' + name"
                    (click)="go(filter)"
                  >
                    {{ name }}
                  </button>
                }
              } @else {
                {{ f.value || '---' }}
              }
            </dd>
          </div>
        </div>
      }
    </dl>
  `,
})
class DetailsDialog {
  protected readonly group = injectBrnDialogContext<Group>();
  /** Un tono de la paleta por dato, en el icono de los que tienen valor. */
  protected readonly hue = hue;
  protected readonly link = LINK;
  private readonly ref = inject(BrnDialogRef);
  private readonly browse = browse(inject(Router));

  protected go(filters: Partial<CatalogFilters>) {
    this.ref.close();
    this.browse(filters);
  }
}
