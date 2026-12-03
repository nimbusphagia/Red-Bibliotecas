import { Component, computed, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideBookCopy, lucideCalendar, lucideCalendarClock } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { LOAN_STATUSES, loanDate, type LoanListItem } from './loan';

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
      class="relative items-stretch rounded-sm bg-card p-4"
      [class]="selected() ? 'border-primary' : 'border-foreground/15 hover:border-foreground/35'"
    >
      <div hlmItemContent class="min-w-0 gap-3">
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

        <ul class="flex min-w-0 flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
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
  readonly loan = input.required<LoanListItem>();
  readonly selected = input(false);
  readonly picked = output<void>();

  protected readonly statuses = LOAN_STATUSES;
  protected readonly facts = computed(() => {
    const l = this.loan();
    return [
      { label: 'Ejemplares', icon: lucideBookCopy, value: this.copies() },
      { label: 'Prestado', icon: lucideCalendar, value: loanDate(l.createdAt) },
      { label: 'Vence', icon: lucideCalendarClock, value: loanDate(l.expiresBy) },
    ];
  });

  /** Cuántos son y, si solo se devolvió una parte, cuántos faltan. */
  private readonly copies = computed(() => {
    const { lineCount: total, openLineCount: open } = this.loan();
    const text = total === 1 ? '1 ejemplar' : `${total} ejemplares`;
    return open > 0 && open < total ? `${text}, ${open} sin devolver` : text;
  });
}
