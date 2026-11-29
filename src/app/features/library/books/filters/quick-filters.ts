import { Component, computed, inject, input, output, resource } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideSlidersHorizontal } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import type { Option } from '../../../../shared/models';
import { BookService } from '../book.service';
import type { CatalogFilters, FilterDialog, FilterField } from './filter-panel';

const labelOf = (options: readonly Option[], id?: number) =>
  options.find((o) => o.id === id)?.label;

/**
 * Botón del panel de filtros (con la cantidad activa) y un botón por campo
 * con su valor elegido. Emite qué abrir; el diálogo lo abre la página.
 */
@Component({
  selector: 'app-quick-filters',
  imports: [HlmBadgeImports, HlmButtonImports, NgIcon],
  host: { role: 'group', 'aria-label': 'Filtros', class: 'flex flex-wrap items-center gap-2' },
  template: `
    <button hlmBtn type="button" size="sm" variant="outline" (click)="opened.emit('all')">
      <ng-icon [svg]="filtersIcon" />
      Filtros
      @if (activeCount() > 0) {
        <span hlmBadge class="h-4 min-w-4 px-1 tabular-nums">{{ activeCount() }}</span>
      }
    </button>
    @for (b of buttons(); track b.field) {
      <button
        hlmBtn
        type="button"
        size="sm"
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

  protected readonly filtersIcon = lucideSlidersHorizontal;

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
