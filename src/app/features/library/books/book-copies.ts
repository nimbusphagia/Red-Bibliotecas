import { Component, computed, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowRightLeft,
  lucideBookUp,
  lucideFlag,
  lucidePrinter,
  lucideRefreshCw,
  lucideTag,
  lucideUndo2,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import type { BookCopy, LabelState } from './book';
import { BookService } from './book.service';
import { WorkingLibrary } from '../working-library';

/** `shelving-unit` de Lucide, que aún no trae la versión de @ng-icons/lucide instalada. */
const lucideShelvingUnit =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" style="stroke-width:var(--ng-icon__stroke-width, 2)"><path d="M12 12V9a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"></path><path d="M16 20v-3a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v3"></path><path d="M20 22V2"></path><path d="M4 12h16"></path><path d="M4 20h16"></path><path d="M4 2v20"></path><path d="M4 4h16"></path></svg>';

/** Placeholders al cargar: tantos como ejemplares, sin pasarse. */
const MAX_PLACEHOLDERS = 5;

/** Acción del tejuelo según su estado. */
const LABEL_ACTIONS: Record<LabelState, { label: string; icon: string }> = {
  LABELLED: { label: 'Imprimir', icon: lucidePrinter },
  OUTDATED: { label: 'Actualizar', icon: lucideRefreshCw },
  UNLABELLED: { label: 'Etiquetar', icon: lucideTag },
  NO_PATTERN: { label: 'Etiquetar', icon: lucideTag },
};

/**
 * Los nombres posibles de cada botón con nombre: van todos apilados y solo se
 * ve el que toca, así el botón mide lo que el más largo y alinea entre filas.
 */
const LABEL_TEXTS = [...new Set(Object.values(LABEL_ACTIONS).map((a) => a.label))];
const LOAN_TEXTS = ['Prestar', 'Devolver'];

/**
 * Ejemplares de un libro, en la página del libro, en una lista de alto fijo
 * con scroll: id, tejuelo, avisos, estante (enlace a su página, con la
 * biblioteca en un tooltip) y acciones. Reportar y mover son solo iconos, con
 * el nombre en un tooltip; prestar y el tejuelo llevan el nombre, del ancho del
 * más largo para que alineen entre filas (ver `LABEL_TEXTS`). Aún no hacen nada.
 */
@Component({
  selector: 'app-book-copies',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    NgIcon,
    RouterLink,
  ],
  // Apilada, alto fijo; en fila, el que deja la página.
  host: {
    class: 'block h-[28rem] overflow-y-auto @4xl/main:h-auto @4xl/main:min-h-0 @4xl/main:flex-1',
  },
  template: `
    @if (copies.error()) {
      <div role="alert" class="flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground">
        No se pudieron cargar los ejemplares
        <button hlmBtn type="button" variant="outline" size="sm" (click)="copies.reload()">
          Reintentar
        </button>
      </div>
    } @else if (copies.isLoading() || library.libraries.isLoading()) {
      <ul role="status" aria-label="Cargando ejemplares" [class]="list">
        @for (i of placeholders(); track i) {
          <li [class]="row">
            <div hlmSkeleton class="h-4 w-10"></div>
            <div hlmSkeleton class="h-4 w-24"></div>
            <div hlmSkeleton class="h-4 w-20"></div>
            <div hlmSkeleton class="h-8 w-[18.75rem]"></div>
          </li>
        }
      </ul>
    } @else {
      <ul [class]="list">
        @for (c of copies.value(); track c.id) {
          <li [class]="row">
            <span class="text-muted-foreground tabular-nums">#{{ c.id }}</span>
            <span class="flex min-w-0 items-center gap-2">
              <span class="min-w-0 truncate">
                @switch (c.label.state) {
                  @case ('NO_PATTERN') {
                    <span class="text-muted-foreground">Sin patrón de tejuelo</span>
                  }
                  @case ('UNLABELLED') {
                    <span class="font-mono">{{ c.label.text }}</span>
                  }
                  @case ('OUTDATED') {
                    <span
                      class="font-mono text-amber-600 dark:text-amber-500"
                      [hlmTooltip]="'Debe ser ' + c.label.text"
                    >
                      {{ c.label.placedText }}
                    </span>
                    <span class="sr-only">(desactualizado, debe ser {{ c.label.text }})</span>
                  }
                  @default {
                    <span class="font-mono">{{ c.label.placedText }}</span>
                  }
                }
              </span>
              <span class="flex shrink-0 gap-1.5">
                @if (c.label.state === 'UNLABELLED') {
                  <span hlmBadge variant="outline">Sin poner</span>
                }
                @if (c.status === 'ON_LOAN') {
                  <span hlmBadge variant="secondary">Prestado</span>
                }
                @if (c.damaged) {
                  <span hlmBadge variant="destructive">Dañado</span>
                }
              </span>
            </span>
            <a
              hlmBtn
              variant="ghost"
              size="sm"
              class="-mx-3 justify-self-start text-muted-foreground"
              [routerLink]="['/organizacion/estantes', c.shelfId]"
              [hlmTooltip]="c.libraryName"
            >
              <ng-icon [svg]="icons.shelf" aria-hidden="true" />
              {{ c.shelfName }}
              <span class="sr-only">({{ c.libraryName }})</span>
            </a>

            <div
              role="group"
              class="flex gap-1.5"
              [attr.aria-label]="'Acciones del ejemplar ' + c.id"
            >
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Reportar"
                hlmTooltip="Reportar"
                [hlmDropdownMenuTrigger]="report"
                align="end"
              >
                <ng-icon [svg]="icons.report" />
              </button>
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Mover"
                hlmTooltip="Mover"
              >
                <ng-icon [svg]="icons.move" />
              </button>
              @let label = labelActions[c.label.state];
              <button hlmBtn type="button" variant="outline" size="sm">
                <ng-icon [svg]="label.icon" aria-hidden="true" />
                <span class="grid">
                  @for (t of labelTexts; track t) {
                    <span class="col-start-1 row-start-1" [class.invisible]="t !== label.label">{{
                      t
                    }}</span>
                  }
                </span>
              </button>
              @let loan = loanAction(c);
              <button hlmBtn type="button" variant="outline" size="sm">
                <ng-icon [svg]="loan.icon" aria-hidden="true" />
                <span class="grid">
                  @for (t of loanTexts; track t) {
                    <span class="col-start-1 row-start-1" [class.invisible]="t !== loan.label">{{
                      t
                    }}</span>
                  }
                </span>
              </button>
            </div>
          </li>
        } @empty {
          <li class="col-span-full px-6 py-3 text-sm text-muted-foreground">No hay ejemplares.</li>
        }
      </ul>
    }

    <ng-template #report>
      <div hlmDropdownMenu>
        <button hlmDropdownMenuItem type="button">Perdido</button>
        <button hlmDropdownMenuItem type="button">Dañado</button>
      </div>
    </ng-template>
  `,
})
export class BookCopies {
  private readonly service = inject(BookService);
  protected readonly library = inject(WorkingLibrary);

  readonly bookId = input.required<number>();
  /** Los que dice la lista; solo para los placeholders. */
  readonly count = input<number | null>(null);

  /** Sin biblioteca (aún cargando) no se pide nada. */
  protected readonly copies = resource({
    params: () => {
      const library = this.library.current();
      return library && { bookId: this.bookId(), library };
    },
    loader: ({ params }) => this.service.copies(params.bookId, params.library),
    defaultValue: [],
  });

  /**
   * Id, tejuelo con sus avisos (sin poner, prestado, dañado), estante y
   * acciones. Las filas son subgrids de la lista, así que cada columna mide lo
   * que su dato más ancho y alinean entre filas; lo que sobra se reparte entre
   * columnas (`justify-between`), con las acciones al final.
   */
  protected readonly list = 'grid grid-cols-[repeat(4,auto)] justify-between gap-x-8';
  protected readonly row =
    'col-span-full grid grid-cols-subgrid items-center border-b px-6 py-3 text-sm';
  protected readonly labelActions = LABEL_ACTIONS;
  protected readonly labelTexts = LABEL_TEXTS;
  protected readonly loanTexts = LOAN_TEXTS;
  protected readonly icons = {
    report: lucideFlag,
    move: lucideArrowRightLeft,
    shelf: lucideShelvingUnit,
  };

  protected readonly placeholders = computed(() => {
    const n = Math.min(Math.max(this.count() ?? 1, 1), MAX_PLACEHOLDERS);
    return Array.from({ length: n }, (_, i) => i);
  });

  protected loanAction(c: BookCopy) {
    return c.status === 'ON_LOAN'
      ? { label: 'Devolver', icon: lucideUndo2 }
      : { label: 'Prestar', icon: lucideBookUp };
  }
}
