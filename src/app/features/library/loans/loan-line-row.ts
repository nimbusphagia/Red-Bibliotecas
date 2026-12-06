import { Component, computed, input } from '@angular/core';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import type { Crumb } from '../../../layout/breadcrumbs';
import { formatDate } from '../../../shared/utils/date';
import type { Status } from '../../../shared/ui/status-badge';
import { CopyTitle } from '../copies/copy-title';
import { COPY_ROW, GONE_COPY_ROW } from '../copies/copy';
import { LOAN_OUTCOMES, type LoanLine, type LoanOutcome } from './loan';

const ON_LOAN: Status = {
  label: 'Prestado',
  description: 'Lo tiene el visitante',
  dot: 'bg-primary',
};

/** Lo sacan del inventario. */
export const REMOVED_OUTCOMES: LoanOutcome[] = ['LOST', 'DISCARDED'];

/**
 * Las columnas de la lista donde van las filas, como la de ejemplares de un libro. La columna
 * del estado tiene ancho fijo si cabe, para que no se pegue al botón. Necesita un `@container`.
 */
export const LOAN_LINE_COLUMNS =
  'grid-cols-[auto_minmax(0,1fr)_auto_auto] gap-x-3 @lg:grid-cols-[auto_minmax(0,1fr)_9rem_auto] @lg:gap-x-6 @2xl:grid-cols-[auto_minmax(0,1fr)_11rem_auto]';

const ROW = `${COPY_ROW} transition-[background-color,border-color,box-shadow] duration-700`;

/**
 * Fila de un ejemplar prestado, una subgrid de la lista: número, título con el tejuelo debajo,
 * fecha de conclusión con el estado debajo y, al final, lo proyectado (p. ej. el botón de devolver).
 */
@Component({
  selector: 'li[app-loan-line-row]',
  imports: [CopyTitle, HlmTooltipImports],
  host: { '[class]': 'rowClass()' },
  template: `
    @let l = line();
    <span class="tabular-nums">#{{ l.copyId }}</span>
    <app-copy-title
      [bookId]="l.bookId"
      [title]="l.bookTitle"
      [label]="l.label"
      [highlight]="l.copyId"
      [from]="from()"
    />
    @let s = status();
    <div class="flex flex-col gap-0.5 text-xs text-muted-foreground">
      <span title="Fecha de conclusión">
        <span class="sr-only">Concluido:</span>
        {{ l.resolvedAt ? date(l.resolvedAt) : '---' }}
      </span>
      <span class="flex items-center gap-1.5" [hlmTooltip]="s.description ?? null">
        <span class="size-1.5 shrink-0 rounded-full" [class]="s.dot" aria-hidden="true"></span>
        <span class="sr-only">Estado:</span>
        {{ s.label }}
      </span>
    </div>
    <ng-content />
  `,
})
export class LoanLineRow {
  readonly line = input.required<LoanLine>();
  /** Las migas de la página, que la del libro pone delante de su título. */
  readonly from = input<readonly Crumb[]>();
  /** Resaltada, p. ej. al llegar desde otra página para devolverlo. */
  readonly flash = input(false);

  protected readonly date = formatDate;
  protected readonly status = computed(() => {
    const outcome = this.line().outcome;
    return outcome ? LOAN_OUTCOMES[outcome] : ON_LOAN;
  });
  protected readonly rowClass = computed(() => {
    const outcome = this.line().outcome;
    if (outcome && REMOVED_OUTCOMES.includes(outcome)) return GONE_COPY_ROW;
    return this.flash() ? `${ROW} border-primary/60 bg-primary/10 ring-2 ring-primary/30` : ROW;
  });
}
