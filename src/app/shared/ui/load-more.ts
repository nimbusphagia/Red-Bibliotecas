import { Component, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideLoaderCircle } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import type { pagedList } from '../utils/paged-list';

/**
 * Fila del final de una lista de `pagedList` mientras haya más páginas: el loader
 * mientras llega la siguiente o el botón para pedirla. Es la fila que mira `end`.
 */
@Component({
  selector: 'app-load-more',
  imports: [HlmButtonImports, NgIcon],
  host: {
    role: 'status',
    class: 'flex items-center justify-center gap-3 px-4 py-3 text-sm text-muted-foreground',
  },
  template: `
    @if (list().more() === 'loading') {
      <ng-icon [svg]="icons.loading" class="animate-spin" aria-hidden="true" />
      Cargando más...
    } @else {
      @if (list().more() === 'error') {
        No se pudieron cargar más
      }
      <button hlmBtn type="button" variant="outline" size="sm" (click)="list().loadMore()">
        {{ list().more() === 'error' ? 'Reintentar' : 'Cargar más' }}
      </button>
    }
  `,
})
export class LoadMore {
  readonly list =
    input.required<
      Pick<ReturnType<typeof pagedList<object, { id: number }>>, 'more' | 'loadMore'>
    >();

  protected readonly icons = { loading: lucideLoaderCircle };
}
