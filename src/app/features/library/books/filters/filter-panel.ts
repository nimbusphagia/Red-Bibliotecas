import { Component, computed, inject, resource, type WritableSignal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideSlidersHorizontal } from '@ng-icons/lucide';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { OptionSearch } from '../../../../shared/forms/option-search';
import type { Option } from '../../../../shared/models';
import type { BookListParams } from '../book';
import { BookService } from '../book.service';

export interface CatalogFilters {
  author?: Option;
  publisher?: Option;
  series?: Option;
  category?: Option;
  subcategory?: Option;
  collection?: Option;
}

export const toBookParams = (f: CatalogFilters): Partial<BookListParams> => ({
  authorId: f.author?.id,
  publisherId: f.publisher?.id,
  seriesId: f.series?.id,
  categoryId: f.category?.id,
  subcategoryId: f.subcategory?.id,
  collectionId: f.collection?.id,
});

export interface FilterPanelData {
  filters: WritableSignal<CatalogFilters>;
}

/**
 * Diálogo de filtros del catálogo:
 * `inject(HlmDialogService).open(FilterPanel, { context: { filters } })`.
 * Cada cambio se aplica al momento; serie aparece con autor, colección con editorial y subcategoría con categoría
 * (serie y colección también si se pusieron desde la lista, sin autor ni editorial).
 */
@Component({
  selector: 'app-filter-panel',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmNativeSelectImports,
    NgIcon,
    OptionSearch,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    @let f = filters();
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="flex items-center gap-2 text-lg">
        <ng-icon [svg]="filtersIcon" />
        Filtros
      </h2>
    </div>

    <div hlmFieldGroup class="gap-5">
      <app-option-search
        label="Autor"
        [value]="f.author ?? null"
        (valueChange)="set({ author: $event ?? undefined, series: undefined })"
        [fetchOptions]="searchAuthors"
      />
      @if (f.author || f.series) {
        <app-option-search
          label="Serie"
          [value]="f.series ?? null"
          (valueChange)="set({ series: $event ?? undefined })"
          [fetchOptions]="searchSeries()"
        />
      }
      <app-option-search
        label="Editorial"
        [value]="f.publisher ?? null"
        (valueChange)="set({ publisher: $event ?? undefined, collection: undefined })"
        [fetchOptions]="searchPublishers"
      />
      @if (collectionOptions().length) {
        <div hlmField>
          <label hlmFieldLabel for="filter-collection">Colección</label>
          <hlm-native-select
            class="w-full"
            selectId="filter-collection"
            [value]="f.collection?.id?.toString() ?? ''"
            (valueChange)="setCollection(toId($event))"
          >
            <option hlmNativeSelectOption value="">Todas</option>
            @for (o of collectionOptions(); track o.id) {
              <option hlmNativeSelectOption [value]="o.id" [selected]="o.id === f.collection?.id">
                {{ o.label }}
              </option>
            }
          </hlm-native-select>
        </div>
      }
      <div class="grid gap-5 sm:grid-cols-2">
        <div hlmField>
          <label hlmFieldLabel for="filter-category">Categoría</label>
          <hlm-native-select
            class="w-full"
            selectId="filter-category"
            [value]="f.category?.id?.toString() ?? ''"
            (valueChange)="setCategory(toId($event))"
          >
            <option hlmNativeSelectOption value="">Todas</option>
            @for (o of categories.value(); track o.id) {
              <option hlmNativeSelectOption [value]="o.id" [selected]="o.id === f.category?.id">
                {{ o.label }}
              </option>
            }
          </hlm-native-select>
        </div>
        @if (subcategories.value().length) {
          <div hlmField>
            <label hlmFieldLabel for="filter-subcategory">Subcategoría</label>
            <hlm-native-select
              class="w-full"
              selectId="filter-subcategory"
              [value]="f.subcategory?.id?.toString() ?? ''"
              (valueChange)="setSubcategory(toId($event))"
            >
              <option hlmNativeSelectOption value="">Todas</option>
              @for (o of subcategories.value(); track o.id) {
                <option hlmNativeSelectOption [value]="o.id" [selected]="o.id === f.subcategory?.id">
                  {{ o.label }}
                </option>
              }
            </hlm-native-select>
          </div>
        }
      </div>
    </div>

    <div hlmDialogFooter>
      <button hlmBtn type="button" variant="outline" (click)="filters.set({})">Limpiar</button>
      <button hlmBtn type="button" (click)="ref.close()">Listo</button>
    </div>
  `,
})
export class FilterPanel {
  private readonly books = inject(BookService);
  protected readonly ref = inject(BrnDialogRef);
  protected readonly filters = injectBrnDialogContext<FilterPanelData>().filters;
  protected readonly filtersIcon = lucideSlidersHorizontal;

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
  private readonly categoryId = computed(() => this.filters().category?.id);
  protected readonly subcategories = resource({
    params: () => this.categoryId(),
    loader: ({ params }) => this.books.subcategories(params),
    defaultValue: [],
  });
  private readonly publisherId = computed(() => this.filters().publisher?.id);
  protected readonly collections = resource({
    params: () => this.publisherId(),
    loader: ({ params }) => this.books.collections(params),
    defaultValue: [],
  });

  /**
   * Las de la editorial elegida. Sin editorial (filtro puesto desde la lista),
   * solo la elegida, para que se vea y se pueda quitar.
   */
  protected readonly collectionOptions = computed(() => {
    const chosen = this.filters().collection;
    if (this.publisherId() !== undefined) return this.collections.value();
    return chosen ? [chosen] : [];
  });

  protected setCollection(id: number | undefined) {
    this.set({ collection: this.collectionOptions().find((o) => o.id === id) });
  }

  protected setCategory(id: number | undefined) {
    this.set({
      category: this.categories.value().find((o) => o.id === id),
      subcategory: undefined,
    });
  }

  protected setSubcategory(id: number | undefined) {
    this.set({ subcategory: this.subcategories.value().find((o) => o.id === id) });
  }

  /** Id elegido en un select; la opción vacía es "sin filtro". */
  protected toId(value: string | null | undefined): number | undefined {
    return value ? Number(value) : undefined;
  }

  protected set(patch: Partial<CatalogFilters>) {
    this.filters.update((f) => ({ ...f, ...patch }));
  }
}
