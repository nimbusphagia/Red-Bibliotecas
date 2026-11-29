import { Component, input, model, resource, signal } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import type { Option } from '../models';
import { debounced } from '../utils/debounced';

/**
 * Busca opciones en el backend y elige una:
 * `<app-option-search label="Autor" [(value)]="author" [fetchOptions]="search" />`.
 * Provisional, hasta usar el combobox de spartan.
 */
@Component({
  selector: 'app-option-search',
  imports: [HlmButtonImports, HlmInputImports],
  template: `
    <label>
      {{ label() }}
      <input
        #box
        hlmInput
        type="search"
        placeholder="Buscar..."
        [value]="search()"
        (input)="search.set(box.value)"
      />
    </label>
    @if (value(); as selected) {
      <p>
        {{ selected.label }}
        <button hlmBtn type="button" variant="ghost" size="sm" (click)="value.set(null)">
          Quitar
        </button>
      </p>
    }
    @if (results.isLoading()) {
      <p role="status">Buscando...</p>
    } @else if (results.error()) {
      <p role="alert">No se pudo buscar</p>
    } @else {
      <ul>
        @for (option of results.value(); track option.id) {
          <li>
            <button hlmBtn type="button" variant="ghost" (click)="value.set(option)">
              {{ option.label }}
              @if (option.detail) {
                · {{ option.detail }}
              }
            </button>
          </li>
        } @empty {
          <li>Sin resultados</li>
        }
      </ul>
    }
  `,
})
export class OptionSearch<Id extends string | number = number> {
  readonly label = input.required<string>();
  readonly value = model<Option<Id> | null>(null);
  readonly fetchOptions = input.required<(search: string) => Promise<Option<Id>[]>>();

  protected readonly search = signal('');
  private readonly query = debounced(this.search);

  protected readonly results = resource({
    params: () => ({ search: this.query(), fetch: this.fetchOptions() }),
    loader: ({ params }) => params.fetch(params.search),
    defaultValue: [],
  });
}
