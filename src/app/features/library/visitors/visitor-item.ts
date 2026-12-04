import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideGraduationCap, lucideIdCard } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { REPUTATIONS, type Visitor, type VisitorFilters } from './visitor';

/**
 * Tarjeta de la lista de visitantes; el nombre lleva a su página. Debajo, el rol
 * y el grado, que filtran la lista.
 */
@Component({
  selector: 'app-visitor-item',
  imports: [HlmBadgeImports, HlmItemImports, NgIcon, RouterLink, StatusBadge],
  host: { class: 'contents' },
  template: `
    @let v = visitor();
    <div
      hlmItem
      variant="outline"
      class="relative items-stretch rounded-sm border-foreground/15 bg-card p-4"
    >
      <div hlmItemContent class="min-w-0 gap-3">
        <div class="flex min-w-0 items-center gap-1.5">
          <a
            class="me-auto min-w-0 truncate rounded-sm text-sm font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
            [title]="v.name"
            [routerLink]="['/prestamos/visitantes', v.id]"
          >
            {{ v.name }}
          </a>
          @if (!v.active) {
            <span hlmBadge variant="secondary" class="text-muted-foreground">Inactivo</span>
          }
          <app-status-badge name="Reputación" [status]="reputations[v.reputation]" />
        </div>

        <ul class="flex min-w-0 gap-x-4 text-xs text-muted-foreground">
          <li class="flex min-w-0 items-center gap-1.5">
            <ng-icon [svg]="icons.role" class="shrink-0" aria-hidden="true" />
            <span class="sr-only">Rol:</span>
            @if (filterable()) {
              <button
                type="button"
                [class]="filterLink"
                [attr.aria-label]="'Filtrar por el rol ' + v.role.label"
                (click)="filterBy.emit({ role: v.role })"
              >
                {{ v.role.label }}
              </button>
            } @else {
              {{ v.role.label }}
            }
          </li>
          @if (v.grade; as grade) {
            <li class="flex min-w-0 items-center gap-1.5">
              <ng-icon [svg]="icons.grade" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">Grado:</span>
              @if (filterable()) {
                <button
                  type="button"
                  [class]="filterLink"
                  [attr.aria-label]="'Filtrar por el grado ' + grade.label"
                  (click)="filterBy.emit({ grade })"
                >
                  {{ grade.label }}
                </button>
              } @else {
                {{ grade.label }}
              }
            </li>
          }
        </ul>
      </div>
    </div>
  `,
})
export class VisitorItem {
  readonly visitor = input.required<Visitor>();
  /** Si el rol y el grado filtran; fuera de la lista, son solo texto. */
  readonly filterable = input(true);
  /** Filtro que pide al pulsar el rol o el grado. */
  readonly filterBy = output<VisitorFilters>();

  protected readonly reputations = REPUTATIONS;
  protected readonly filterLink =
    'truncate rounded-sm outline-none hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50';
  protected readonly icons = { role: lucideIdCard, grade: lucideGraduationCap };
}
