import { Component, computed, inject, input, output, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideArrowRightLeft,
  lucideBookCopy,
  lucidePencil,
  lucidePrinter,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { lucideShelvingUnit } from '../../../shared/ui/icons';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { LabelText } from '../books/label-text';
import { WorkingLibrary } from '../working-library';
import { GENERAL_SHELF, type Shelf } from './shelf';
import { ShelfService } from './shelf.service';

/** Detalles del estante elegido en la lista: sus ejemplares, con el título y el tejuelo. */
@Component({
  selector: 'app-shelf-detail',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    LabelText,
    NgIcon,
    RouterLink,
    StatusBadge,
  ],
  // Con la lista al lado, ocupa el alto de la columna y solo los ejemplares hacen scroll.
  host: { class: '@container flex flex-col gap-5 @4xl/main:h-full' },
  template: `
    <button
      hlmBtn
      type="button"
      variant="ghost"
      size="sm"
      class="-ms-2 self-start @4xl/main:hidden"
      (click)="closed.emit()"
    >
      <ng-icon [svg]="icons.back" aria-hidden="true" />
      Volver a la lista
    </button>

    @let s = shelf();
    <section
      aria-labelledby="shelf-heading"
      class="flex min-h-0 flex-col rounded-md border bg-card"
    >
      <header class="flex flex-col gap-2 px-4 py-3">
        <div class="flex min-w-0 items-center gap-2">
          <ng-icon [svg]="icons.shelf" class="shrink-0 text-muted-foreground" aria-hidden="true" />
          <h2 id="shelf-heading" class="min-w-0 truncate font-medium" [title]="s.name">
            {{ s.name }}
          </h2>
          <!-- Como en la tarjeta del estante, junto al nombre. -->
          @if (s.default) {
            <app-status-badge name="Estante" [status]="general" />
          }
          @if (copies.value(); as list) {
            <span
              hlmBadge
              variant="outline"
              class="text-muted-foreground tabular-nums"
              tabindex="0"
              [hlmTooltip]="copiesLabel(list.length)"
            >
              <ng-icon [svg]="icons.copies" aria-hidden="true" />
              <span aria-hidden="true">{{ list.length }}</span>
              <span class="sr-only">{{ copiesLabel(list.length) }}</span>
            </span>
          }
          <button
            hlmBtn
            type="button"
            variant="outline"
            size="xs"
            class="ms-auto h-7 px-2.5"
            (click)="edit.emit()"
          >
            <ng-icon [svg]="icons.edit" />
            Editar
          </button>
        </div>
        <p class="text-xs break-words text-muted-foreground">
          {{ s.description ?? 'Sin descripción' }}
        </p>
      </header>
      <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
      @if (copies.error()) {
        <div role="alert" class="flex items-center gap-3 p-4 text-sm text-muted-foreground">
          No se pudieron cargar los ejemplares
          <button hlmBtn type="button" variant="outline" size="sm" (click)="copies.reload()">
            Reintentar
          </button>
        </div>
      } @else if (copies.isLoading()) {
        <ul role="status" aria-label="Cargando ejemplares" [class]="list">
          @for (i of placeholders; track i) {
            <li [class]="row">
              <div hlmSkeleton class="h-4 w-10"></div>
              <div [class]="cell">
                <div hlmSkeleton class="h-4 w-40"></div>
                <div hlmSkeleton class="h-3 w-24"></div>
              </div>
              <div class="flex gap-2">
                <div hlmSkeleton class="size-7 rounded-md"></div>
                <div hlmSkeleton class="size-7 rounded-md"></div>
              </div>
            </li>
          }
        </ul>
      } @else if (copies.value()?.length) {
        <ul [class]="list" aria-label="Ejemplares del estante">
          @for (c of copies.value(); track c.id) {
            <li [class]="row" class="bg-muted/40">
              <span class="tabular-nums">#{{ c.id }}</span>
              <div [class]="cell">
                <a
                  class="max-w-full rounded-sm break-words outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  [routerLink]="['/libros', c.bookId]"
                  [queryParams]="{ ejemplar: c.id }"
                >
                  {{ c.bookTitle ?? 'Libro' }}
                </a>
                <span class="max-w-full truncate text-xs text-muted-foreground" title="Tejuelo">
                  @if (c.label) {
                    <app-label-text [text]="c.label" />
                  } @else {
                    ---
                  }
                </span>
              </div>
              <!-- Como en los ejemplares de la página del libro; aún no hacen nada. -->
              <div
                role="group"
                class="flex shrink-0 gap-2 [&>button]:size-7"
                [attr.aria-label]="'Acciones del ejemplar ' + c.id"
              >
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
                <button
                  hlmBtn
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Imprimir"
                  hlmTooltip="Imprimir"
                >
                  <ng-icon [svg]="icons.print" />
                </button>
              </div>
            </li>
          }
        </ul>
      } @else {
        <p class="p-4 text-sm text-muted-foreground">No hay ejemplares en este estante.</p>
      }
    </section>
  `,
})
export class ShelfDetail {
  private readonly service = inject(ShelfService);
  private readonly library = inject(WorkingLibrary);

  readonly shelf = input.required<Shelf>();
  /** Volver a la lista, cuando no caben los dos. */
  readonly closed = output<void>();
  /** Cambiar el nombre o la descripción. */
  readonly edit = output<void>();

  /** Aparte, para no volver a pedirlos si solo cambia el estante. */
  private readonly shelfId = computed(() => this.shelf().id);
  protected readonly copies = resource({
    params: () => {
      const library = this.library.current();
      return library && { id: this.shelfId(), library };
    },
    loader: ({ params }) => this.service.copies(params.id, params.library),
  });

  protected readonly general = GENERAL_SHELF;
  protected readonly placeholders = [1, 2, 3];
  protected readonly icons = {
    back: lucideArrowLeft,
    edit: lucidePencil,
    copies: lucideBookCopy,
    move: lucideArrowRightLeft,
    print: lucidePrinter,
    shelf: lucideShelvingUnit,
  };

  protected copiesLabel(n: number) {
    return n === 1 ? '1 ejemplar' : `${n} ejemplares`;
  }

  /**
   * Como los ejemplares de un préstamo: número, título (tejuelo debajo) y acciones.
   * Las filas son subgrids, así que el número mide lo del más ancho y alinea entre filas.
   */
  protected readonly list =
    'grid min-h-0 grid-cols-[auto_minmax(0,1fr)_auto] content-start gap-x-5 gap-y-2 overflow-y-auto p-3';
  protected readonly row =
    'col-span-full grid grid-cols-subgrid items-center rounded-md border px-3 py-2 text-sm';
  protected readonly cell = 'flex min-w-0 flex-col items-start gap-0.5';
}
