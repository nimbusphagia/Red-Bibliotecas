import { Component, computed, inject, input, output, resource } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import type { Option } from '../../../../shared/models';
import { BookService } from '../book.service';
import { type CatalogFilters, type FilterDialog, type FilterField } from './filter-panel';

const labelOf = (options: readonly Option[], id?: number) =>
  options.find((o) => o.id === id)?.label;

/**
 * Botón del panel de filtros (con la cantidad activa) y un botón por campo
 * con su valor elegido. Emite qué abrir; el diálogo lo abre la página.
 */
@Component({
  selector: 'app-quick-filters',
  imports: [HlmButtonImports],
  host: { role: 'group', 'aria-label': 'Filtros' },
  template: `
    <button hlmBtn type="button" variant="outline" (click)="opened.emit('all')">
      Filtros
      @if (activeCount() > 0) {
        ({{ activeCount() }})
      }
    </button>
    @for (b of buttons(); track b.field) {
      <button
        hlmBtn
        type="button"
        [variant]="b.active ? 'secondary' : 'ghost'"
        [attr.aria-pressed]="b.active"
        (click)="opened.emit(b.field)"
      >
        {{ b.label }}
      </button>
    }
  `,
})
export class QuickFilters {
  private readonly books = inject(BookService);

  readonly filters = input.required<CatalogFilters>();
  readonly opened = output<FilterDialog>();

  private readonly categories = resource({
    loader: () => this.books.categories(),
    defaultValue: [],
  });
  private readonly subcategories = resource({
    loader: () => this.books.subcategories(),
    defaultValue: [],
  });

  protected readonly activeCount = computed(
    () => Object.values(this.filters()).filter((v) => v !== undefined).length,
  );

  protected readonly buttons = computed(() => {
    const f = this.filters();
    const buttons: { field: FilterField; label: string; active: boolean }[] = [
      { field: 'author', label: f.author?.label ?? 'Autor', active: !!f.author },
      { field: 'publisher', label: f.publisher?.label ?? 'Editorial', active: !!f.publisher },
      {
        field: 'category',
        label: labelOf(this.categories.value(), f.categoryId) ?? 'Categoría',
        active: f.categoryId !== undefined,
      },
      {
        field: 'subcategory',
        label: labelOf(this.subcategories.value(), f.subcategoryId) ?? 'Subcategoría',
        active: f.subcategoryId !== undefined,
      },
    ];
    return buttons;
  });
}
