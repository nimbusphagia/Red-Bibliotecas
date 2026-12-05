import { Component, computed, inject, input, output, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowLeft } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { CopiesBadge } from '../../../shared/ui/copies-badge';
import { lucideShelvingUnit } from '../../../shared/ui/icons';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { formatDateTime } from '../../../shared/utils/date';
import { CopyTitle } from '../copies/copy-title';
import { COPY_LIST, COPY_ROW, shownLabel } from '../copies/copy';
import { WorkingLibrary } from '../working-library';
import { MOVEMENT_REASONS, MOVEMENT_TYPES, type Movement } from './movement';
import { MovementService } from './movement.service';

/**
 * Detalles del movimiento elegido en la lista: quién lo firmó, las notas y sus ejemplares, cada uno
 * con su tejuelo y su estante.
 */
@Component({
  selector: 'app-movement-detail',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmSkeletonImports,
    CopiesBadge,
    CopyTitle,
    NgIcon,
    RetryAlert,
    RouterLink,
  ],
  // Como el detalle de un estante: ocupa el alto de la columna y solo los ejemplares hacen scroll.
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

    @let m = movement();
    <section
      aria-labelledby="movement-heading"
      class="flex min-h-0 flex-1 flex-col rounded-md border bg-card"
    >
      <header class="flex flex-col gap-2 px-4 py-3">
        <div class="flex min-w-0 items-center gap-2">
          <h2 id="movement-heading" class="min-w-0 truncate font-medium">
            {{ types[m.type].label }} #{{ m.id }}
          </h2>
          <span hlmBadge variant="outline" class="text-muted-foreground">
            <span class="sr-only">Motivo:</span>
            {{ reasons[m.reason] }}
          </span>
          <app-copies-badge class="ms-auto" [count]="m.copyCount" />
        </div>
        <p class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>{{ date(m.createdAt) }}</span>
          <span>Firmado por {{ m.signedByName }}</span>
        </p>
        <p class="text-xs break-words text-muted-foreground">{{ m.notes ?? 'Sin notas' }}</p>
      </header>
      <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
      @if (detail.error()) {
        <app-retry-alert
          class="p-4"
          message="No se pudieron cargar los ejemplares"
          (retry)="detail.reload()"
        />
      } @else if (detail.value(); as d) {
        <ul [class]="list" aria-label="Ejemplares del movimiento">
          @for (c of d.copies; track c.copyId) {
            <li [class]="row">
              <span class="tabular-nums">#{{ c.copyId }}</span>
              <app-copy-title
                [bookId]="c.bookId"
                [title]="c.bookTitle"
                [label]="shownLabel(c)"
                [highlight]="c.copyId"
              />
              <a
                class="flex max-w-48 items-center gap-1 justify-self-end rounded-sm text-xs text-muted-foreground focus-ring hover:underline"
                [title]="'Estante: ' + c.shelfName"
                [routerLink]="['/libros/estantes', c.shelfId]"
              >
                <ng-icon [svg]="icons.shelf" class="shrink-0" aria-hidden="true" />
                <span class="sr-only">Estante:</span>
                <span class="truncate">{{ c.shelfName }}</span>
              </a>
            </li>
          }
        </ul>
      } @else {
        <ul role="status" aria-label="Cargando ejemplares" [class]="list">
          @for (i of placeholders; track i) {
            <li [class]="row">
              <div hlmSkeleton class="h-4 w-10"></div>
              <div class="flex min-w-0 flex-col items-start gap-0.5">
                <div hlmSkeleton class="h-4 w-40"></div>
                <div hlmSkeleton class="h-3 w-24"></div>
              </div>
              <div hlmSkeleton class="h-3 w-24 justify-self-end"></div>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class MovementDetail {
  private readonly service = inject(MovementService);
  private readonly library = inject(WorkingLibrary);

  readonly movement = input.required<Movement>();
  /** Volver a la lista, cuando no caben los dos. */
  readonly closed = output<void>();

  /** Aparte, para no volver a pedirlos si solo cambia el objeto. */
  private readonly movementId = computed(() => this.movement().id);
  protected readonly detail = resource({
    params: () => {
      const library = this.library.current();
      return library && { id: this.movementId(), library };
    },
    loader: ({ params }) => this.service.detail(params.id, params.library),
  });

  protected readonly types = MOVEMENT_TYPES;
  protected readonly reasons = MOVEMENT_REASONS;
  protected readonly date = formatDateTime;
  protected readonly shownLabel = shownLabel;
  protected readonly placeholders = [1, 2, 3];
  protected readonly icons = {
    back: lucideArrowLeft,
    shelf: lucideShelvingUnit,
  };

  /** Como los ejemplares de un estante: número, título (tejuelo debajo) y, a la derecha, el estante. */
  protected readonly list = `${COPY_LIST} min-h-0 grid-cols-[auto_minmax(0,1fr)_auto] content-start gap-x-5 overflow-y-auto`;
  protected readonly row = COPY_ROW;
}
