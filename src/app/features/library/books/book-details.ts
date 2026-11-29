import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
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
  lucideNotebookPen,
  lucidePalette,
  lucidePenLine,
} from '@ng-icons/lucide';
import { volumeName, names, type BookListItem } from './book';

interface Field {
  label: string;
  value: string;
  icon: string;
}

interface Group {
  title: string;
  fields: Field[];
  /**
   * Ocupa el alto que sobra y llena primero la columna izquierda; si no, sus
   * datos van por filas.
   */
  fill: boolean;
}

/**
 * Dos columnas del mismo ancho. Por filas (con grid) o, para la que se estira,
 * de arriba abajo: en fila con los ejemplares la tarjeta tiene el alto que le
 * deja la de arriba (`min-h-0`), así que la izquierda se llena hasta abajo y lo
 * que no cabe pasa a la de al lado (`column-fill: auto`), sin scroll. Apilada
 * no tiene alto, y las columnas se equilibran.
 */
const BY_ROWS = 'grid @md/main:grid-cols-2';
const BY_COLUMNS =
  '@md/main:columns-2 @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:[column-fill:auto]';

/** Campos de la ficha por tarjetas; salen todos, aunque estén vacíos. */
const groups = (b: BookListItem): Group[] => [
  {
    title: 'Clasificación',
    fill: false,
    fields: [
      { label: 'Categoría', value: b.category ?? '', icon: lucideFolder },
      { label: 'Subcategoría', value: b.subcategory ?? '', icon: lucideFolderTree },
      { label: 'Dewey', value: b.deweyNumber ?? '', icon: lucideHash },
      { label: 'ISBN', value: b.isbn ?? '', icon: lucideBarcode },
    ],
  },
  {
    title: 'Detalles',
    fill: true,
    fields: [
      {
        label: b.writers.length > 1 ? 'Escritores' : 'Escritor',
        value: names(b.writers),
        icon: lucidePenLine,
      },
      {
        label: b.illustrators.length > 1 ? 'Ilustradores' : 'Ilustrador',
        value: names(b.illustrators),
        icon: lucidePalette,
      },
      {
        label: b.translators.length > 1 ? 'Traductores' : 'Traductor',
        value: names(b.translators),
        icon: lucideLanguages,
      },
      {
        label: b.editors.length > 1 ? 'Editores' : 'Editor',
        value: names(b.editors),
        icon: lucideNotebookPen,
      },
      { label: 'Editorial', value: b.publisherName ?? '', icon: lucideBuilding2 },
      {
        label: 'Colección',
        value: b.collection ? volumeName(b.collection) : '',
        icon: lucideLibrary,
      },
      { label: 'Serie', value: b.series ? volumeName(b.series) : '', icon: lucideLayers },
      { label: 'Año', value: b.publicationYear?.toString() ?? '', icon: lucideCalendar },
      { label: 'País', value: b.country ?? '', icon: lucideGlobe },
      { label: 'Páginas', value: b.pageCount?.toString() ?? '', icon: lucideBookOpen },
    ],
  },
];

/**
 * Ficha del libro, junto a los ejemplares en su página: clasificación y, debajo,
 * detalles, cada una en una tarjeta con sus datos en dos columnas del
 * mismo ancho (ver `BY_COLUMNS`). Cada dato lleva su icono, el nombre encima
 * y el valor debajo. Sale todo aunque esté vacío, con «---».
 */
@Component({
  selector: 'app-book-details',
  imports: [NgIcon],
  host: { class: 'flex min-h-0 flex-col gap-6' },
  template: `
    @for (g of groups(); track g.title; let i = $index) {
      <section
        class="flex flex-col rounded-md border bg-card"
        [class]="g.fill ? 'flex-1 @4xl/main:min-h-0' : 'shrink-0'"
        [attr.aria-labelledby]="'details-' + i"
      >
        <h2 class="border-b px-4 py-2.5 text-base font-semibold" [id]="'details-' + i">
          {{ g.title }}
        </h2>
        <!-- Sin gap vertical (las columnas no lo tienen): el mb-4 de cada dato. -->
        <dl class="gap-x-8 px-4 pt-4" [class]="g.fill ? byColumns : byRows">
          @for (f of g.fields; track f.label) {
            <div class="mb-4 flex break-inside-avoid items-center gap-3">
              <span
                class="flex size-9 shrink-0 items-center justify-center rounded-full border text-muted-foreground"
                aria-hidden="true"
              >
                <ng-icon [svg]="f.icon" />
              </span>
              <div class="min-w-0 text-sm">
                <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
                <dd
                  class="font-medium break-words"
                  [class.font-normal]="!f.value"
                  [class.text-muted-foreground]="!f.value"
                >
                  {{ f.value || '---' }}
                </dd>
              </div>
            </div>
          }
        </dl>
      </section>
    }
  `,
})
export class BookDetails {
  readonly book = input.required<BookListItem>();

  protected readonly groups = computed(() => groups(this.book()));
  protected readonly byColumns = BY_COLUMNS;
  protected readonly byRows = BY_ROWS;
}
