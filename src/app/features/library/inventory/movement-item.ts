import { Component, computed, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowDown, lucideArrowUp, lucideBookCopy, lucidePenLine } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { formatLongDate } from '../../../shared/utils/date';
import { plural } from '../../../shared/utils/plural';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { MOVEMENT_REASONS, MOVEMENT_TYPES, type Movement, type MovementReason } from './movement';

const REASON_DOTS: Partial<Record<MovementReason, string>> = {
  LOSS: 'bg-damaged',
  DAMAGE: 'bg-damaged',
};

/**
 * Tarjeta de la lista de movimientos: el número, la fecha, el motivo, quien lo firmó y los
 * ejemplares. Al pulsarla se elige, para verlos.
 */
@Component({
  selector: 'app-movement-item',
  imports: [HlmBadgeImports, HlmItemImports, NgIcon, StatusBadge],
  host: { class: 'contents' },
  template: `
    @let m = movement();
    <div
      hlmItem
      variant="outline"
      class="relative items-stretch rounded-sm bg-card p-4"
      [class]="selected() ? 'border-primary' : 'border-foreground/15 hover:border-foreground/35'"
    >
      <div hlmItemContent class="min-w-0 gap-3">
        <div class="flex min-w-0 items-center gap-1.5">
          <!-- El número, como el de los ejemplares; el botón ya lo lee. -->
          <span
            hlmBadge
            variant="outline"
            class="shrink-0 px-1.5 font-normal text-muted-foreground tabular-nums"
            aria-hidden="true"
            >#{{ m.id }}</span
          >
          <!-- El botón cubre toda la tarjeta. -->
          <button
            type="button"
            class="min-w-0 text-start text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-sm focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
            [attr.aria-pressed]="selected()"
            (click)="picked.emit()"
          >
            <span class="block truncate">
              <span class="sr-only">{{ types[m.type].label }} #{{ m.id }} del</span>
              {{ date(m.createdAt) }}
            </span>
          </button>
          <!-- Arriba las entradas y abajo las salidas, en verde y rojo; el tipo ya lo lee el título.
               Va por encima del botón, para que se vea su title. -->
          <span
            hlmBadge
            variant="outline"
            class="relative shrink-0 px-1.5"
            [class]="
              m.type === 'EXIT'
                ? 'border-destructive/50 text-destructive'
                : 'border-reliable/50 text-reliable'
            "
            aria-hidden="true"
            [title]="types[m.type].label"
          >
            <ng-icon [svg]="m.type === 'ENTRY' ? icons.entry : icons.exit" />
          </span>
          <app-status-badge class="ms-auto" name="Motivo" [status]="reason()" />
        </div>

        <ul class="flex min-w-0 flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          @for (f of facts(); track f.label) {
            <li class="flex min-w-0 items-center gap-1.5" [title]="f.label">
              <ng-icon [svg]="f.icon" class="shrink-0" aria-hidden="true" />
              <span class="sr-only">{{ f.label }}:</span>
              <span class="truncate">{{ f.value }}</span>
            </li>
          }
        </ul>
      </div>
    </div>
  `,
})
export class MovementItem {
  readonly movement = input.required<Movement>();
  readonly selected = input(false);
  readonly picked = output<void>();

  protected readonly date = formatLongDate;
  protected readonly types = MOVEMENT_TYPES;
  protected readonly icons = { entry: lucideArrowUp, exit: lucideArrowDown };
  /** El motivo; las pérdidas y los daños, con un punto rojo. */
  protected readonly reason = computed(() => {
    const { reason } = this.movement();
    return { label: MOVEMENT_REASONS[reason], dot: REASON_DOTS[reason] };
  });
  protected readonly facts = computed(() => {
    const m = this.movement();
    return [
      { label: 'Firmado por', icon: lucidePenLine, value: m.signedByName },
      {
        label: 'Ejemplares',
        icon: lucideBookCopy,
        value: plural(m.copyCount, 'ejemplar', 'ejemplares'),
      },
    ];
  });
}
