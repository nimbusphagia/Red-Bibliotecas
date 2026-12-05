import { Component, computed, inject, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { injectBrnDialogContext } from '@spartan-ng/brain/dialog';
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
import { PeopleField } from './people-field';

interface Field {
  label: string;
  value: string;
  icon: string;
  /** Si son personas, sus nombres: en la tarjeta, los que caben y cuántos faltan (ver `PeopleField`). */
  names?: string[];
}

/** Un tipo de colaborador, en singular o plural según cuántos haya. */
const people = (list: Contributor[], one: string, many: string, icon: string): Field => ({
  label: list.length > 1 ? many : one,
  value: names(list),
  icon,
  names: list.map((p) => p.name),
});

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

/**
 * Los tonos de la paleta (ver `styles.css`) para los iconos de los detalles, en
 * la tarjeta y en el diálogo; enteros para que Tailwind los vea.
 */
const HUES = [
  'border-hue-1/40 bg-hue-1/15 text-hue-1',
  'border-hue-2/40 bg-hue-2/15 text-hue-2',
  'border-hue-3/40 bg-hue-3/15 text-hue-3',
  'border-hue-4/40 bg-hue-4/15 text-hue-4',
  'border-hue-5/40 bg-hue-5/15 text-hue-5',
  'border-hue-6/40 bg-hue-6/15 text-hue-6',
  'border-hue-7/40 bg-hue-7/15 text-hue-7',
  'border-hue-8/40 bg-hue-8/15 text-hue-8',
  'border-hue-9/40 bg-hue-9/15 text-hue-9',
  'border-hue-10/40 bg-hue-10/15 text-hue-10',
];

/** Los mismos tonos, en la tarjeta: solo al pasar el ratón por encima (ver `transition`). */
const HOVER_HUES = [
  'group-hover:border-hue-1/40 group-hover:bg-hue-1/15 group-hover:text-hue-1',
  'group-hover:border-hue-2/40 group-hover:bg-hue-2/15 group-hover:text-hue-2',
  'group-hover:border-hue-3/40 group-hover:bg-hue-3/15 group-hover:text-hue-3',
  'group-hover:border-hue-4/40 group-hover:bg-hue-4/15 group-hover:text-hue-4',
  'group-hover:border-hue-5/40 group-hover:bg-hue-5/15 group-hover:text-hue-5',
  'group-hover:border-hue-6/40 group-hover:bg-hue-6/15 group-hover:text-hue-6',
  'group-hover:border-hue-7/40 group-hover:bg-hue-7/15 group-hover:text-hue-7',
  'group-hover:border-hue-8/40 group-hover:bg-hue-8/15 group-hover:text-hue-8',
  'group-hover:border-hue-9/40 group-hover:bg-hue-9/15 group-hover:text-hue-9',
  'group-hover:border-hue-10/40 group-hover:bg-hue-10/15 group-hover:text-hue-10',
];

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
      { label: 'Editorial', value: b.publisher?.name ?? '', icon: lucideBuilding2 },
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
    truncate: false,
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
        class="group flex shrink-0 flex-col rounded-sm border border-dashed border-foreground/25"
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
                class="flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-300"
                [class]="f.value ? hues[j % hues.length] : 'text-muted-foreground'"
                aria-hidden="true"
              >
                <ng-icon [svg]="f.icon" />
              </span>
              @if (g.truncate && f.names) {
                <div appPeopleField [label]="f.label" [names]="f.names"></div>
              } @else {
                <div class="min-w-0 text-sm">
                  <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
                  <dd
                    [class]="g.truncate ? 'truncate' : 'break-words'"
                    [class.text-muted-foreground]="!f.value"
                    [attr.title]="g.truncate && f.value ? f.value : null"
                  >
                    {{ f.value || '---' }}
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

  protected readonly groups = computed(() => groups(this.book()));
  protected readonly byColumns = BY_COLUMNS;
  protected readonly byRows = BY_ROWS;
  /**
   * El icono de cada dato con valor, de un tono de la paleta (en los detalles, el
   * mismo que en el diálogo), al pasar el ratón por la tarjeta.
   */
  protected readonly hues = HOVER_HUES;
  protected readonly icons = { expand: lucideArrowUpRight };
  private readonly dialog = inject(HlmDialogService);

  /**
   * Abre los datos de la tarjeta, enteros, en un diálogo: angosto, pero crece
   * con los valores largos hasta un tope, y ahí los parte en líneas.
   */
  protected open(group: Group) {
    this.dialog.open(DetailsDialog, {
      closeLabel: 'Cerrar',
      contentClass: 'sm:w-fit sm:min-w-md sm:max-w-2xl',
      context: group,
    });
  }
}

/** Los datos de una tarjeta de la ficha, sin cortar; el icono de cada uno, de un color. */
@Component({
  selector: 'app-details-dialog',
  imports: [HlmDialogImports, NgIcon],
  // El título separado de los datos por una línea, como en las tarjetas.
  host: { class: 'flex flex-col gap-5' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">{{ group.title }}</h2>
    </div>
    <div class="h-px bg-border" aria-hidden="true"></div>
    <dl class="grid gap-x-10 gap-y-5 sm:grid-cols-2">
      @for (f of group.fields; track f.label; let i = $index) {
        <div class="flex min-w-0 items-start gap-3">
          <span
            class="flex size-8 shrink-0 items-center justify-center rounded-full border"
            [class]="f.value ? hues[i % hues.length] : 'text-muted-foreground'"
            aria-hidden="true"
          >
            <ng-icon [svg]="f.icon" />
          </span>
          <div class="flex min-w-0 flex-col gap-0.5 text-sm">
            <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
            <dd class="leading-snug break-words" [class.text-muted-foreground]="!f.value">
              {{ f.value || '---' }}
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
  protected readonly hues = HUES;
}
