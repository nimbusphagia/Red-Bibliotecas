import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports, HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import {
  lucideAlignLeft,
  lucideBarcode,
  lucideBook,
  lucideBookCopy,
  lucideBookOpen,
  lucideBookmark,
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
import type { BookFormState } from './book-fields';
import { BookService } from './book.service';
import { PeopleField } from './people-field';
import { OptionList } from '../../../shared/forms/option-list';
import { OptionSearch } from '../../../shared/forms/option-search';
import type { CatalogFilters } from './filters/filter-panel';
import { countryName, searchCountries, toCountry, type Option } from '../../../shared/models';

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
  /** El recuadro de los detalles donde va, como los grupos del formulario. */
  section?: Section;
  /** Con el formulario, el campo con el que se llena. */
  control?: Control;
  /** Ocupa las dos columnas de su grupo. */
  wide?: boolean;
}

/** Los datos de los detalles que se llenan desde la ficha. */
type Control =
  | Role
  | 'title'
  | 'description'
  | 'publisher'
  | 'year'
  | 'collection'
  | 'series'
  | 'country'
  | 'pages'
  | 'tags';

/** Los colaboradores por rol. */
type Role = 'writers' | 'illustrators' | 'translators' | 'editors';

/** Lo que muestra el campo de cada rol. */
const ROLES: Record<Role, { one: string; many: string; placeholder: string }> = {
  writers: { one: 'Escritor', many: 'Escritores', placeholder: 'Buscar escritor...' },
  illustrators: { one: 'Ilustrador', many: 'Ilustradores', placeholder: 'Buscar ilustrador...' },
  translators: { one: 'Traductor', many: 'Traductores', placeholder: 'Buscar traductor...' },
  editors: { one: 'Editor', many: 'Editores', placeholder: 'Buscar editor...' },
};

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

/** Los recuadros de los detalles, como los grupos del formulario. */
type Section = 'main' | 'authorship' | 'edition';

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
 * 6 filas, de arriba abajo: la izquierda se llena y lo demás pasa a la de al lado.
 */
const BY_ROWS = 'grid @md/main:grid-cols-2';
const BY_COLUMNS = 'grid grid-flow-col grid-cols-2 grid-rows-6';

/** Un valor que se puede pulsar para ver sus libros, como en la lista. */
const LINK = 'max-w-full rounded-sm text-start align-bottom hover:underline focus-ring';

/** Abre la lista de libros con esos filtros, que le llegan en el estado de la navegación. */
const browse = (router: Router) => (filters: Partial<CatalogFilters> | undefined) => {
  if (filters) void router.navigate(['/libros'], { state: { filters } });
};

/**
 * Campos de la ficha por tarjetas, por filas en el orden del formulario del alta; salen
 * todos, aunque estén vacíos.
 */
const groups = (b: BookListItem, copies: number): Group[] => [
  {
    title: 'Detalles',
    fill: false,
    truncate: true,
    fields: [
      // El título y, debajo, la descripción y los descriptores, en la primera columna.
      {
        label: 'Título',
        value: b.title.trim(),
        icon: lucideBook,
        section: 'main',
        control: 'title',
      },
      {
        label: 'Descripción',
        value: b.description?.trim() ?? '',
        icon: lucideAlignLeft,
        section: 'main',
        control: 'description',
        wide: true,
      },
      ...(
        [
          ['writers', lucidePenLine],
          ['illustrators', lucidePalette],
          ['translators', lucideLanguages],
          ['editors', lucideNotebookPen],
        ] as const
      ).map(([role, icon]) => ({
        ...people(b[role], ROLES[role].one, ROLES[role].many, icon),
        section: 'authorship' as const,
        control: role,
      })),
      ...[
        {
          label: 'Editorial',
          value: b.publisher?.name ?? '',
          icon: lucideBuilding2,
          filters: only(b.publisher && { publisher: option(b.publisher) }),
          control: 'publisher' as const,
        },
        {
          label: 'Año',
          value: b.publicationYear?.toString() ?? '',
          icon: lucideCalendar,
          control: 'year' as const,
        },
        {
          label: 'Colección',
          value: b.collection ? volumeName(b.collection) : '',
          icon: lucideLibrary,
          filters: only(b.collection && { collection: option(b.collection) }),
          control: 'collection' as const,
        },
        {
          label: 'Serie',
          value: b.series ? volumeName(b.series) : '',
          icon: lucideLayers,
          filters: only(b.series && { series: option(b.series) }),
          control: 'series' as const,
        },
        {
          label: 'País',
          value: b.country ? countryName(b.country) : '',
          icon: lucideGlobe,
          control: 'country' as const,
        },
        {
          label: 'Páginas',
          value: b.pageCount?.toString() ?? '',
          icon: lucideBookOpen,
          control: 'pages' as const,
        },
      ].map((f) => ({ ...f, section: 'edition' as const })),
      // Los descriptores, en un solo campo, con el título y la descripción.
      {
        label: b.tags.length > 1 ? 'Descriptores' : 'Descriptor',
        value: b.tags.join(', '),
        icon: lucideBookmark,
        names: b.tags,
        section: 'main',
        control: 'tags',
        wide: true,
      },
    ],
  },
  {
    title: 'Clasificación',
    fill: false,
    truncate: false,
    fields: [
      { label: 'Dewey', value: b.deweyNumber ?? '', icon: lucideHash },
      { label: 'ISBN', value: b.isbn ?? '', icon: lucideBarcode },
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
    ],
  },
  {
    title: 'Ejemplares',
    fill: false,
    truncate: false,
    fields: [
      {
        label: 'Ejemplares a registrar',
        value: Number.isInteger(copies) && copies > 0 ? copies.toString() : '',
        icon: lucideBookCopy,
      },
    ],
  },
];

/**
 * Copia de `BookDetails` para la vista previa del alta, con todos los campos
 * del formulario y en su orden (ver `groups`); se prueba aquí sin tocar la
 * ficha de la página del libro.
 *
 * Ficha del libro, junto a los ejemplares en su página: detalles y, debajo,
 * clasificación, cada una en un recuadro discontinuo como el de los
 * descriptores, con sus datos en dos columnas del mismo ancho (ver
 * `BY_COLUMNS`). Cada dato lleva su icono, el nombre encima y el valor debajo.
 * Sale todo aunque esté vacío, con «---». En los detalles los valores se
 * cortan en una línea; el botón de la cabecera los abre enteros en un diálogo.
 */
@Component({
  selector: 'app-new-book-details',
  imports: [
    FormField,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmTextareaImports,
    NgIcon,
    NgTemplateOutlet,
    OptionList,
    OptionSearch,
    PeopleField,
  ],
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
        @let sections = sectionsOf(g);
        @if (sections.length && form(); as state) {
          @let m = state.model();
          @let form = state.form;
          <!--
            Con el formulario, los detalles se llenan aquí: cada dato con su campo, en
            el mismo orden y con su icono, y una línea entre grupos.
          -->
          <!--
            A lo ancho de la página, un grupo por columna (separadas por una línea) para
            que entre sin scroll; angosta, uno debajo del otro.
          -->
          <div
            class="flex flex-col gap-5 p-4 @4xl/main:grid @4xl/main:grid-cols-3 @4xl/main:items-start @4xl/main:gap-8"
          >
            @for (sec of sections; track sec.key; let first = $first) {
              @if (!first) {
                <div class="h-px shrink-0 bg-border @4xl/main:hidden" aria-hidden="true"></div>
              }
              <div
                class="@container/fields min-w-0"
                [class.@4xl/main:border-l]="!first"
                [class.@4xl/main:pl-8]="!first"
              >
                <div class="grid gap-5" [class]="sectionGrid[sec.key]">
                  @for (item of sec.fields; track item.j) {
                    @let key = item.f.control;
                    <div class="min-w-0" [class.@xs/fields:col-span-2]="item.f.wide">
                      @if (key && roleOf(key); as role) {
                        <app-option-list
                          [label]="roles[role].one"
                          [plural]="roles[role].many"
                          [placeholder]="roles[role].placeholder"
                          [icon]="item.f.icon"
                          [value]="m[role]"
                          (valueChange)="setRole(state, role, $event)"
                          [fetchOptions]="searchAuthors"
                        />
                      } @else {
                        @switch (key) {
                          @case ('title') {
                            <div hlmField [forceInvalid]="!!error(form.title)">
                              <label hlmFieldLabel for="new-book-title">
                                <ng-icon
                                  [svg]="item.f.icon"
                                  class="text-muted-foreground"
                                  aria-hidden="true"
                                />
                                {{ item.f.label }}
                              </label>
                              <input
                                hlmInput
                                id="new-book-title"
                                placeholder="Cien años de soledad"
                                [formField]="form.title"
                              />
                              <hlm-field-error [forceShow]="!!error(form.title)">
                                {{ error(form.title) }}
                              </hlm-field-error>
                            </div>
                          }
                          @case ('description') {
                            <div hlmField>
                              <label hlmFieldLabel for="new-book-description">
                                <ng-icon
                                  [svg]="item.f.icon"
                                  class="text-muted-foreground"
                                  aria-hidden="true"
                                />
                                {{ item.f.label }}
                              </label>
                              <textarea
                                hlmTextarea
                                id="new-book-description"
                                rows="3"
                                placeholder="De qué trata el libro..."
                                [formField]="form.description"
                              ></textarea>
                            </div>
                          }
                          @case ('publisher') {
                            <app-option-search
                              label="Editorial"
                              placeholder="Buscar editorial..."
                              [icon]="item.f.icon"
                              [value]="m.publisher"
                              (valueChange)="
                                state.set({
                                  publisher: $event,
                                  collection: null,
                                  collectionVolume: null,
                                })
                              "
                              [fetchOptions]="searchPublishers"
                            />
                          }
                          @case ('year') {
                            <div hlmField [forceInvalid]="!!error(form.publicationYear)">
                              <label hlmFieldLabel for="new-book-year">
                                <ng-icon
                                  [svg]="item.f.icon"
                                  class="text-muted-foreground"
                                  aria-hidden="true"
                                />
                                {{ item.f.label }}
                              </label>
                              <input
                                hlmInput
                                id="new-book-year"
                                type="number"
                                placeholder="1967"
                                [formField]="form.publicationYear"
                              />
                              <hlm-field-error [forceShow]="!!error(form.publicationYear)">
                                {{ error(form.publicationYear) }}
                              </hlm-field-error>
                            </div>
                          }
                          @case ('collection') {
                            <app-option-search
                              label="Colección"
                              [placeholder]="
                                m.publisher ? 'Buscar colección...' : 'Elige la editorial'
                              "
                              [icon]="item.f.icon"
                              [value]="m.collection"
                              (valueChange)="
                                state.set({
                                  collection: $event,
                                  collectionVolume: $event ? m.collectionVolume : null,
                                })
                              "
                              [fetchOptions]="searchCollections()"
                              [disabled]="!m.publisher"
                            />
                          }
                          @case ('series') {
                            <app-option-search
                              label="Serie"
                              [placeholder]="
                                m.writers.length ? 'Buscar serie...' : 'Elige un escritor'
                              "
                              [icon]="item.f.icon"
                              [value]="m.series"
                              (valueChange)="
                                state.set({
                                  series: $event,
                                  seriesVolume: $event ? m.seriesVolume : null,
                                })
                              "
                              [fetchOptions]="searchSeries()"
                              [disabled]="!m.writers.length"
                            />
                          }
                          @case ('country') {
                            <app-option-search
                              label="País"
                              placeholder="Buscar país..."
                              [icon]="item.f.icon"
                              [value]="country()"
                              (valueChange)="state.set({ country: $event?.id ?? '' })"
                              [fetchOptions]="searchCountries"
                            />
                          }
                          @case ('tags') {
                            <app-option-list
                              label="Descriptor"
                              plural="Descriptores"
                              placeholder="Buscar descriptor..."
                              [icon]="item.f.icon"
                              [value]="m.tags"
                              (valueChange)="state.set({ tags: $event })"
                              [fetchOptions]="searchTags"
                            />
                          }
                          @case ('pages') {
                            <div hlmField [forceInvalid]="!!error(form.pageCount)">
                              <label hlmFieldLabel for="new-book-pages">
                                <ng-icon
                                  [svg]="item.f.icon"
                                  class="text-muted-foreground"
                                  aria-hidden="true"
                                />
                                {{ item.f.label }}
                              </label>
                              <input
                                hlmInput
                                id="new-book-pages"
                                type="number"
                                placeholder="471"
                                [formField]="form.pageCount"
                              />
                              <hlm-field-error [forceShow]="!!error(form.pageCount)">
                                {{ error(form.pageCount) }}
                              </hlm-field-error>
                            </div>
                          }
                        }
                      }
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        } @else {
          <dl class="gap-x-6 px-4 pt-3" [class]="g.fill ? byColumns : byRows">
            @for (f of g.fields; track $index; let j = $index) {
              <div class="mb-3 flex min-w-0 items-center gap-2.5">
                <ng-container *ngTemplateOutlet="field; context: { $implicit: f, j: j, g: g }" />
              </div>
            }
          </dl>
        }
      </section>
    }

    <!-- Un dato: su icono, de un color si tiene valor, el nombre encima y el valor debajo. -->
    <ng-template #field let-f let-j="j" let-g="g">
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
                [attr.aria-label]="'Ver los libros con ' + f.label.toLowerCase() + ' ' + f.value"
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
    </ng-template>
  `,
})
export class NewBookDetails {
  readonly book = input.required<BookListItem>();
  /** Los ejemplares a registrar, que no son del libro. */
  readonly copies = input(1);
  /** El formulario del alta: con él, cada recuadro de los detalles se puede llenar desde la ficha. */
  readonly form = input<BookFormState>();
  /** Solo una de las tarjetas, para ponerlas en columnas distintas. */
  readonly part = input<'all' | 'details' | 'classification' | 'copies'>('all');
  /**
   * Sin él, los valores son solo texto, no llevan a la lista de libros (p. ej.
   * en la vista previa del alta, para no dejarla sin querer).
   */
  readonly linked = input(true);

  protected readonly groups = computed(() => {
    const [details, classification, copies] = groups(this.book(), this.copies());
    const all = {
      all: [details, classification, copies],
      details: [details],
      classification: [classification],
      copies: [copies],
    }[this.part()];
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
  protected readonly roles = ROLES;
  /**
   * Las columnas de cada grupo, según su ancho: los de un solo dato por fila
   * (título, autores), en una; la edición, en dos desde 20rem.
   */
  protected readonly sectionGrid: Record<Section, string> = {
    main: '',
    authorship: '',
    edition: '@xs/fields:grid-cols-2',
  };

  protected roleOf(key: Control): Role | null {
    return key in ROLES ? (key as Role) : null;
  }

  /** Primer error del campo, ya tocado (como en el formulario). */
  protected error(field: FieldTree<unknown>): string | null {
    const state = field();
    if (!state.touched() || !state.invalid()) return null;
    return state.errors().find((e) => e.message)?.message ?? null;
  }

  protected setRole(state: BookFormState, role: Role, people: Option[]) {
    state.set({ [role]: people });
  }

  /** Los datos de cada recuadro, con su posición en la tarjeta (para el color). */
  protected sectionsOf(g: Group) {
    const sections: { key: Section; fields: { f: Field; j: number }[] }[] = [];
    g.fields.forEach((f, j) => {
      if (!f.section) return;
      let section = sections.find((s) => s.key === f.section);
      if (!section) sections.push((section = { key: f.section, fields: [] }));
      section.fields.push({ f, j });
    });
    return sections;
  }

  // Lo que necesitan los campos para buscar, como en el formulario (sin crear opciones).
  private readonly service = inject(BookService);
  private readonly model = computed(() => this.form()?.model());
  protected readonly country = computed(() => toCountry(this.model()?.country ?? ''));
  protected readonly searchCountries = searchCountries;
  protected readonly searchAuthors = (s: string) => this.service.searchAuthors(s);
  protected readonly searchPublishers = (s: string) => this.service.searchPublishers(s);
  protected readonly searchTags = (s: string) => this.service.searchTags(s);
  protected readonly searchSeries = computed(() => {
    const authorId = this.model()?.writers[0]?.id;
    return (s: string) =>
      authorId === undefined ? Promise.resolve([]) : this.service.searchSeries(s, authorId);
  });
  /** Las colecciones de la editorial elegida, filtradas por lo que se escribe. */
  protected readonly searchCollections = computed(() => {
    const publisherId = this.model()?.publisher?.id;
    return async (s: string) => {
      if (publisherId === undefined) return [];
      const text = s.trim().toLowerCase();
      const all = await this.service.collections(publisherId);
      return all.filter((o) => o.label.toLowerCase().includes(text));
    };
  });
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
      @for (f of group.fields; track $index; let i = $index) {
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
