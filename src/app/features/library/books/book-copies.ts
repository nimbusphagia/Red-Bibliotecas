import { Component, computed, inject, input, resource } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowRightLeft,
  lucideBookUp,
  lucideChevronDown,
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
 * Ejemplares de un libro, bajo su fila en la lista. Las acciones aún no hacen
 * nada.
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
  ],
  host: { class: 'block border-t bg-muted/30' },
  template: `
    @if (copies.error()) {
      <div
        role="alert"
        class="flex items-center gap-3 px-4 py-3 ps-8 text-sm text-muted-foreground"
      >
        No se pudieron cargar los ejemplares
        <button hlmBtn type="button" variant="outline" size="sm" (click)="copies.reload()">
          Reintentar
        </button>
      </div>
    } @else if (copies.isLoading()) {
      <ul role="status" aria-label="Cargando ejemplares" class="divide-y">
        @for (i of placeholders(); track i) {
          <li [class]="row">
            <div hlmSkeleton class="h-4 w-10"></div>
            <div hlmSkeleton class="h-4 w-24"></div>
            <div hlmSkeleton class="h-8 w-28 @2xl/main:w-80"></div>
          </li>
        }
      </ul>
    } @else {
      <ul class="divide-y">
        @for (c of copies.value(); track c.id) {
          <li [class]="row">
            <span class="text-muted-foreground tabular-nums">#{{ c.id }}</span>
            <span class="flex min-w-0 items-center gap-2">
              @switch (c.label.state) {
                @case ('NO_PATTERN') {
                  <span class="text-muted-foreground">Sin patrón de tejuelo</span>
                }
                @case ('UNLABELLED') {
                  <span class="truncate font-mono">{{ c.label.text }}</span>
                  <span hlmBadge variant="outline">Sin poner</span>
                }
                @case ('OUTDATED') {
                  <span
                    class="truncate font-mono text-amber-600 dark:text-amber-500"
                    [hlmTooltip]="'Debe ser ' + c.label.text"
                  >
                    {{ c.label.placedText }}
                  </span>
                  <span class="sr-only">(desactualizado, debe ser {{ c.label.text }})</span>
                }
                @default {
                  <span class="truncate font-mono">{{ c.label.placedText }}</span>
                }
              }
              @if (c.status === 'ON_LOAN') {
                <span hlmBadge variant="secondary">Prestado</span>
              }
              @if (c.damaged) {
                <span hlmBadge variant="destructive">Dañado</span>
              }
            </span>

            <div
              role="group"
              class="flex gap-2.5"
              [attr.aria-label]="'Acciones del ejemplar ' + c.id"
            >
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="sm"
                class="gap-2 px-3"
                aria-label="Reportar"
                [hlmDropdownMenuTrigger]="report"
                align="end"
              >
                <ng-icon [svg]="icons.report" />
                <span class="hidden @2xl/main:inline">Reportar</span>
                <ng-icon [svg]="icons.more" />
              </button>
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="sm"
                class="gap-2 px-3"
                aria-label="Mover"
              >
                <ng-icon [svg]="icons.move" />
                <span class="hidden @2xl/main:inline">Mover</span>
              </button>
              @let loan = loanAction(c);
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="sm"
                class="gap-2 px-3"
                [attr.aria-label]="loan.label"
              >
                <ng-icon [svg]="loan.icon" />
                <span class="hidden @2xl/main:inline">{{ loan.label }}</span>
              </button>
              @let label = labelActions[c.label.state];
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="sm"
                class="gap-2 px-3"
                [attr.aria-label]="label.label"
              >
                <ng-icon [svg]="label.icon" />
                <span class="hidden @2xl/main:inline">{{ label.label }}</span>
              </button>
            </div>
          </li>
        } @empty {
          <li class="px-4 py-3 ps-8 text-sm text-muted-foreground">No hay ejemplares.</li>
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

  readonly bookId = input.required<number>();
  /** Los que dice la lista; solo para los placeholders. */
  readonly count = input<number | null>(null);

  protected readonly copies = resource({
    params: () => this.bookId(),
    loader: ({ params }) => this.service.copies(params),
    defaultValue: [],
  });

  /** Ejemplar (con sangría), tejuelo y acciones. */
  protected readonly row =
    'grid grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-4 px-4 py-2 ps-8 text-sm';
  protected readonly labelActions = LABEL_ACTIONS;
  protected readonly icons = {
    report: lucideFlag,
    more: lucideChevronDown,
    move: lucideArrowRightLeft,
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
