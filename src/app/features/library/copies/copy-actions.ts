import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowDown, lucideArrowUp, lucideFlag, lucideHammer } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { LabelDialog, type LabelDialogData } from '../books/label-dialog';
import { WorkingLibrary } from '../working-library';
import { type Copy, LABEL_ACTIONS, LABEL_BUTTON } from './copy';

/**
 * Acciones de un ejemplar, solo iconos con el nombre en un tooltip: reportar o reparar, el
 * tejuelo y prestar o devolver. Reparar, actualizar y devolver, resaltadas. El tejuelo lleva a
 * Tejuelos con el ejemplar marcado o, sin patrón, abre el del libro; las demás aún no hacen nada.
 */
@Component({
  selector: 'app-copy-actions',
  imports: [HlmButtonImports, HlmDropdownMenuImports, HlmTooltipImports, NgIcon, RouterLink],
  host: {
    role: 'group',
    class: 'flex shrink-0 items-center justify-end gap-2 *:size-7',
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
    @let label = labelActions[c.label.state];
    @if (c.label.state === 'NO_PATTERN') {
      <button
        hlmBtn
        type="button"
        variant="outline"
        size="icon-sm"
        [attr.aria-label]="label.label"
        [hlmTooltip]="label.label"
        (click)="editPattern()"
      >
        <ng-icon [svg]="label.icon" />
      </button>
    } @else {
      <a
        hlmBtn
        variant="outline"
        size="icon-sm"
        [class]="labelButton[c.label.state]"
        [attr.aria-label]="label.label"
        [hlmTooltip]="label.label"
        routerLink="/libros/tejuelos"
        [queryParams]="{ ejemplar: c.id }"
      >
        <ng-icon [svg]="label.icon" />
      </a>
    }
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
  private readonly library = inject(WorkingLibrary);
  private readonly dialog = inject(HlmDialogService);

  readonly copy = input.required<Copy>();
  /** Su libro, para crear el patrón si no tiene. */
  readonly bookId = input.required<number>();
  /** Se guardó el patrón del libro: cambia el tejuelo de sus ejemplares. */
  readonly labelChanged = output<void>();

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
  };

  /** Sin patrón, lo crea en un diálogo, como en la página del libro. */
  protected editPattern() {
    const library = this.library.current();
    if (!library) return;
    this.dialog
      .open(LabelDialog, {
        closeLabel: 'Cerrar',
        context: { bookId: this.bookId(), library } satisfies LabelDialogData,
      })
      .closed$.subscribe((saved) => {
        if (saved) this.labelChanged.emit();
      });
  }
}
