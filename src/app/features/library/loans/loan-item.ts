import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideBookCopy, lucideCalendar, lucideCalendarClock } from '@ng-icons/lucide';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { LOAN_STATUSES, loanDate, type LoanListItem } from './loan';

/**
 * Tarjeta de la lista de préstamos: el visitante (lleva a su página, con los libros
 * prestados), el estado, los ejemplares y las fechas.
 */
@Component({
  selector: 'app-loan-item',
  imports: [HlmItemImports, NgIcon, RouterLink, StatusBadge],
  host: { class: 'contents' },
  template: `
    @let l = loan();
    <div
      hlmItem
      variant="outline"
      class="relative items-stretch rounded-sm border-foreground/15 bg-card p-4"
    >
      <div hlmItemContent class="min-w-0 gap-3">
        <div class="flex min-w-0 items-center gap-1.5">
          <a
            class="me-auto min-w-0 truncate rounded-sm text-sm font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
            [title]="l.visitorName"
            [routerLink]="['/visitantes', l.visitorId]"
          >
            {{ l.visitorName }}
          </a>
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
