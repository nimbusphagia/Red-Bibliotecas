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
  /** Sus datos van por columnas, de 5 en 5; si no, por filas. */
  fill: boolean;
}

/**
 * Dos columnas del mismo ancho. Por filas o, en la de detalles, siempre en
 * 5 filas, de arriba abajo: la izquierda se llena y lo demás pasa a la de al lado.
 */
const BY_ROWS = 'grid @md/main:grid-cols-2';
const BY_COLUMNS = 'grid grid-flow-col grid-cols-2 grid-rows-5';

/** Campos de la ficha por tarjetas; salen todos, aunque estén vacíos. */
const groups = (b: BookListItem): Group[] => [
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
];

/**
 * Ficha del libro, junto a los ejemplares en su página: detalles y, debajo,
 * clasificación, cada una en una tarjeta con sus datos en dos columnas del
 * mismo ancho (ver `BY_COLUMNS`). Cada dato lleva su icono, el nombre encima
 * y el valor debajo. Sale todo aunque esté vacío, con «---».
 */
@Component({
  selector: 'app-book-details',
  imports: [NgIcon],
  host: { class: 'flex min-h-0 flex-col gap-8' },
  template: `
    @for (g of groups(); track g.title; let i = $index) {
      <section
        class="flex shrink-0 flex-col rounded-md border bg-card @4xl/main:flex-1"
        [attr.aria-labelledby]="'details-' + i"
      >
        <h2 class="px-4 py-3.5 text-base font-medium" [id]="'details-' + i">
          {{ g.title }}
        </h2>
        <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
        <dl class="gap-x-8 px-4 pt-4" [class]="g.fill ? byColumns : byRows">
          @for (f of g.fields; track f.label) {
            <div class="mb-4 flex items-center gap-3">
              <span
                class="flex size-9 shrink-0 items-center justify-center rounded-full border"
                [class.text-muted-foreground]="!f.value"
                aria-hidden="true"
              >
                <ng-icon [svg]="f.icon" />
              </span>
              <div class="min-w-0 text-sm">
                <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
                <dd class="break-words" [class.text-muted-foreground]="!f.value">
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
