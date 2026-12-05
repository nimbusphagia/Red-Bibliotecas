import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowRightLeft,
  lucideArrowUp,
  lucideFlag,
  lucideHammer,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { type Copy, LABEL_ACTIONS, LABEL_BUTTON } from './copy';

/**
 * Acciones de un ejemplar, solo iconos con el nombre en un tooltip: reportar o reparar, mover (si `move`), el
 * tejuelo y prestar o devolver. Reparar, etiquetar, actualizar y devolver, resaltadas. Aún no hacen nada.
 */
@Component({
  selector: 'app-copy-actions',
  imports: [HlmButtonImports, HlmDropdownMenuImports, HlmTooltipImports, NgIcon],
  host: {
    role: 'group',
    class: 'flex shrink-0 items-center justify-end gap-2 [&>button]:size-7',
    '[attr.aria-label]': "'Acciones del ejemplar ' + copy().id",
  },
  template: `
    @let c = copy();
    @if (c.damaged) {
      <button
        hlmBtn
        type="button"
        variant="outline"
        class="border-damaged/50 text-damaged hover:text-damaged dark:border-damaged/50"
        size="icon-sm"
        aria-label="Reparar"
        hlmTooltip="Reparar"
      >
        <ng-icon [svg]="icons.repair" />
      </button>
    } @else {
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
    }
    @if (move()) {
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
    }
    @let label = labelActions[c.label.state];
    <button
      hlmBtn
      type="button"
      variant="outline"
      size="icon-sm"
      [class]="labelButton[c.label.state]"
      [attr.aria-label]="label.label"
      [hlmTooltip]="label.label"
    >
      <ng-icon [svg]="label.icon" />
    </button>
    @let loan = loanAction();
    <button
      hlmBtn
      type="button"
      [variant]="c.onLoan ? 'default' : 'outline'"
      size="icon-sm"
      [attr.aria-label]="loan.label"
      [hlmTooltip]="loan.label"
    >
      <ng-icon [svg]="loan.icon" />
    </button>

    <ng-template #report>
      <div hlmDropdownMenu>
        <button hlmDropdownMenuItem type="button">Perdido</button>
        <button hlmDropdownMenuItem type="button">Dañado</button>
      </div>
    </ng-template>
  `,
})
export class CopyActions {
  readonly copy = input.required<Copy>();
  /** Si lleva el botón de mover (en la página del libro no). */
  readonly move = input(true);

  protected readonly loanAction = computed(() =>
    this.copy().onLoan
      ? { label: 'Devolver', icon: lucideArrowDown }
      : { label: 'Prestar', icon: lucideArrowUp },
  );
  protected readonly labelActions = LABEL_ACTIONS;
  protected readonly labelButton = LABEL_BUTTON;
  protected readonly icons = {
    repair: lucideHammer,
    report: lucideFlag,
    move: lucideArrowRightLeft,
  };
}
