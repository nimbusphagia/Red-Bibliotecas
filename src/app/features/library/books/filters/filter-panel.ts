import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, resource, type WritableSignal } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { OptionSearch } from '../../../../shared/forms/option-search';
import type { Option } from '../../../../shared/models';
import type { BookListParams } from '../book';
import { BookService } from '../book.service';

export interface CatalogFilters {
  author?: Option;
  publisher?: Option;
  series?: Option;
  categoryId?: number;
  subcategoryId?: number;
  collectionId?: number;
}

export const toBookParams = (f: CatalogFilters): Partial<BookListParams> => ({
  authorId: f.author?.id,
  publisherId: f.publisher?.id,
  seriesId: f.series?.id,
  categoryId: f.categoryId,
  subcategoryId: f.subcategoryId,
  collectionId: f.collectionId,
});

export type FilterField = 'author' | 'publisher' | 'category' | 'subcategory';

/** Campos que el panel completo ("all") muestra, y que tienen botón rápido. */
export const PANEL_FIELDS: readonly FilterField[] = [
  'author',
  'publisher',
  'category',
  'subcategory',
];

/** Qué abrir: el panel completo o un solo campo. */
export type FilterDialog = FilterField | 'all';

export interface FilterPanelData {
  filters: WritableSignal<CatalogFilters>;
  open: FilterDialog;
}

/**
 * Diálogo de filtros del catálogo: `inject(Dialog).open(FilterPanel, { data })`.
 * Con un solo campo, elegir un valor cierra el diálogo; el panel completo
 * queda abierto y agrega serie (con autor) y colección (con editorial).
 */
@Component({
  selector: 'app-filter-panel',
  imports: [HlmButtonImports, OptionSearch],
  template: `
    @let f = filters();
    <h2>{{ all ? 'Filtros' : 'Filtrar' }}</h2>
    @if (all) {
      <button hlmBtn type="button" variant="secondary" (click)="filters.set({})">Limpiar</button>
    }
    <button hlmBtn type="button" variant="ghost" (click)="ref.close()">Cerrar</button>

    @if (shows('author')) {
      <app-option-search
        label="Autor"
        [value]="f.author ?? null"
        (valueChange)="set({ author: $event ?? undefined, series: undefined })"
        [fetchOptions]="searchAuthors"
      />
    }
    @if (shows('publisher')) {
      <app-option-search
        label="Editorial"
        [value]="f.publisher ?? null"
        (valueChange)="set({ publisher: $event ?? undefined, collectionId: undefined })"
        [fetchOptions]="searchPublishers"
      />
    }
    @if (all && f.author) {
      <app-option-search
        label="Serie"
        [value]="f.series ?? null"
        (valueChange)="set({ series: $event ?? undefined })"
        [fetchOptions]="searchSeries()"
      />
    }
    @if (all && collections.value().length) {
      <label>
        Colección
        <select #collection (change)="set({ collectionId: idOf(collection) })">
          <option value="">Todas</option>
          @for (o of collections.value(); track o.id) {
            <option [value]="o.id" [selected]="o.id === f.collectionId">{{ o.label }}</option>
          }
        </select>
      </label>
    }
    @if (shows('category')) {
      <label>
        Categoría
        <select #category (change)="set({ categoryId: idOf(category) })">
          <option value="">Todas</option>
          @for (o of categories.value(); track o.id) {
            <option [value]="o.id" [selected]="o.id === f.categoryId">{{ o.label }}</option>
          }
        </select>
      </label>
    }
    @if (shows('subcategory')) {
      <label>
        Subcategoría
        <select #subcategory (change)="set({ subcategoryId: idOf(subcategory) })">
          <option value="">Todas</option>
          @for (o of subcategories.value(); track o.id) {
            <option [value]="o.id" [selected]="o.id === f.subcategoryId">{{ o.label }}</option>
          }
        </select>
      </label>
    }
  `,
})
export class FilterPanel {
  private readonly books = inject(BookService);
  protected readonly ref = inject(DialogRef);
  private readonly data = inject<FilterPanelData>(DIALOG_DATA);

  protected readonly filters = this.data.filters;
  protected readonly all = this.data.open === 'all';

  protected readonly searchAuthors = (s: string) => this.books.searchAuthors(s);
  protected readonly searchPublishers = (s: string) => this.books.searchPublishers(s);
  // Una función nueva por autor: así OptionSearch vuelve a pedir al cambiarlo.
  private readonly authorId = computed(() => this.filters().author?.id);
  protected readonly searchSeries = computed(() => {
    const authorId = this.authorId();
    return (s: string) =>
      authorId === undefined ? Promise.resolve([]) : this.books.searchSeries(s, authorId);
  });

  protected readonly categories = resource({
    loader: () => this.books.categories(),
    defaultValue: [],
  });
  protected readonly subcategories = resource({
    loader: () => this.books.subcategories(),
    defaultValue: [],
  });
  private readonly publisherId = computed(() => this.filters().publisher?.id);
  protected readonly collections = resource({
    params: () => this.publisherId(),
    loader: ({ params }) => this.books.collections(params),
    defaultValue: [],
  });

  protected shows(field: FilterField) {
    return (this.all && PANEL_FIELDS.includes(field)) || this.data.open === field;
  }

  /** Id elegido en un `<select>`; la opción vacía es "sin filtro". */
  protected idOf(select: HTMLSelectElement): number | undefined {
    return select.value ? Number(select.value) : undefined;
  }

  protected set(patch: Partial<CatalogFilters>) {
    this.filters.update((f) => ({ ...f, ...patch }));
    if (!this.all) this.ref.close();
  }
}
