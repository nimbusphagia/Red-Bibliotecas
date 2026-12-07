import { Component, computed, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideBookCopy, lucideCalendar, lucideCalendarClock } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { formatDate } from '../../../shared/utils/date';
import { plural } from '../../../shared/utils/plural';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { LOAN_STATUSES, type Loan } from './loan';

/**
 * Tarjeta de la lista de préstamos: el visitante, el id, el estado, los ejemplares y las
 * fechas. Al pulsarla se elige, para ver sus detalles.
 */
@Component({
  selector: 'app-loan-item',
  imports: [HlmBadgeImports, HlmItemImports, NgIcon, StatusBadge],
  host: { class: 'contents' },
  template: `
    @let l = loan();
    <div
      hlmItem
      variant="outline"
      class="relative items-stretch rounded-sm bg-card"
      [class.p-4]="!compact()"
      [class.px-4]="compact()"
      [class.py-4]="compact()"
      [class]="selected() ? 'border-primary' : 'border-foreground/15 hover:border-foreground/35'"
    >
      <div hlmItemContent class="min-w-0" [class]="compact() ? 'gap-2' : 'gap-3'">
        <div class="flex min-w-0 items-center gap-1.5">
          <!-- El botón cubre toda la tarjeta. -->
          <button
            type="button"
            class="min-w-0 text-start text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-sm focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
            [attr.aria-pressed]="selected()"
            (click)="picked.emit()"
          >
            <span class="block truncate" [title]="l.visitorName">{{ l.visitorName }}</span>
          </button>
          <span hlmBadge variant="secondary" class="me-auto text-muted-foreground tabular-nums">
            #{{ l.id }}
          </span>
          <app-status-badge name="Estado" [status]="statuses[l.status]" />
        </div>

        <ul
          class="flex min-w-0 gap-x-4 gap-y-1.5 text-xs text-muted-foreground"
          [class]="compact() ? 'overflow-hidden whitespace-nowrap' : 'flex-wrap'"
        >
          @for (f of facts(); track f.label) {
            <li class="flex items-center gap-1.5" [title]="f.label">
              <ng-icon [svg]="f.icon" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">{{ f.label }}:</span>
              {{ f.value }}
            </li>
          }
        </ul>
      </div>
    </div>
  `,
})
export class LoanItem {
  readonly loan = input.required<Loan>();
  readonly selected = input(false);
  /** Más baja, con los datos en una sola línea, para listas cortas como la del inicio. */
  readonly compact = input(false);
  readonly picked = output<void>();

  protected readonly statuses = LOAN_STATUSES;
  protected readonly facts = computed(() => {
    const l = this.loan();
    const copies = plural(l.lineCount, 'ejemplar', 'ejemplares');
    return [
      { label: 'Ejemplares', icon: lucideBookCopy, value: copies },
      { label: 'Prestado', icon: lucideCalendar, value: formatDate(l.createdAt) },
      { label: 'Vence', icon: lucideCalendarClock, value: formatDate(l.expiresBy) },
    ];
  });
}
