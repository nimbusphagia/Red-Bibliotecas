import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowDown, lucideArrowUp, lucideFlag, lucideHammer } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { Session } from '../../../core/auth/session';
import { LabelDialog, type LabelDialogData } from '../books/label-dialog';
import type { ExitReason } from '../inventory/movement';
import { LoanService } from '../loans/loan.service';
import { WorkingLibrary } from '../working-library';
import { ConditionDialog, type ConditionDialogData } from './condition-dialog';
import { type Copy, LABEL_ACTIONS, LABEL_BUTTON } from './copy';
import type { CopyCondition } from './copy.service';

/**
 * Acciones de un ejemplar, solo iconos con el nombre en un tooltip: reportar o reparar, el
 * tejuelo y prestar o devolver. Reparar, actualizar y devolver, resaltadas. Dañado y reparar
 * piden el motivo; el tejuelo lleva a Tejuelos con el ejemplar marcado o, sin patrón, abre el del
 * libro. Prestar lleva al préstamo nuevo con el ejemplar marcado y devolver, a su préstamo con
 * el ejemplar resaltado. Perdido lleva a la salida con el ejemplar marcado y el motivo pérdida.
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
    @let blocked = conditionBlocked();
    @if (c.damaged) {
      <!-- El tooltip va fuera para que salga también desactivado, con el porqué. -->
      <span class="flex" [hlmTooltip]="blocked ?? 'Reparar'">
        <button
          hlmBtn
          type="button"
          variant="outline"
          class="size-7 border-damaged/50 text-damaged hover:text-damaged dark:border-damaged/50"
          size="icon-sm"
          aria-label="Reparar"
          [disabled]="!!blocked"
          (click)="setCondition('repair')"
        >
          <ng-icon [svg]="icons.repair" />
        </button>
      </span>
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
    @if (c.onLoan) {
      <button
        hlmBtn
        type="button"
        size="icon-sm"
        [attr.aria-label]="loan.label"
        [hlmTooltip]="loan.label"
        [disabled]="finding()"
        [attr.aria-busy]="finding()"
        (click)="returnCopy()"
      >
        <ng-icon [svg]="loan.icon" />
      </button>
    } @else {
      <a
        hlmBtn
        variant="outline"
        size="icon-sm"
        [attr.aria-label]="loan.label"
        [hlmTooltip]="loan.label"
        routerLink="/prestamos/nuevo"
        [queryParams]="{ ejemplar: c.id }"
      >
        <ng-icon [svg]="loan.icon" />
      </a>
    }

    <ng-template #report>
      <div hlmDropdownMenu>
        <button hlmDropdownMenuItem type="button" [disabled]="!!blocked" (triggered)="reportLost()">
          Perdido
        </button>
        <button
          hlmDropdownMenuItem
          type="button"
          [disabled]="!!blocked"
          (triggered)="setCondition('damage')"
        >
          Dañado
        </button>
        @if (blocked) {
          <p class="max-w-48 px-2 py-1.5 text-xs text-muted-foreground">{{ blocked }}</p>
        }
      </div>
    </ng-template>
  `,
})
export class CopyActions {
  private readonly library = inject(WorkingLibrary);
  private readonly dialog = inject(HlmDialogService);
  private readonly session = inject(Session);
  private readonly loans = inject(LoanService);
  private readonly router = inject(Router);

  readonly copy = input.required<Copy>();
  /** Su libro, para crear el patrón si no tiene. */
  readonly bookId = input.required<number>();
  /** Se guardó el patrón del libro o se reportó o reparó el ejemplar. */
  readonly changed = output<void>();

  /** Por qué no se puede reportar perdido o dañado ni reparar; `null` si se puede. */
  protected readonly conditionBlocked = computed(() => {
    if (this.session.account()?.role !== 'LIBRARIAN') return 'Solo un bibliotecario';
    if (this.copy().onLoan) return 'Está prestado';
    return null;
  });

  protected readonly loanAction = computed(() =>
    this.copy().onLoan
      ? { label: 'Devolver', icon: lucideArrowDown }
      : { label: 'Prestar', icon: lucideArrowUp },
  );
  /** Mientras busca su préstamo para devolverlo. */
  protected readonly finding = signal(false);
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
        if (saved) this.changed.emit();
      });
  }

  /**
   * Lleva a su préstamo en la página de préstamos, con el ejemplar resaltado; si no lo
   * encuentra, a los préstamos sin más.
   */
  protected async returnCopy() {
    const library = this.library.current();
    if (!library) return;
    this.finding.set(true);
    try {
      const open = await this.loans.findOpenLine(this.copy().id, library).catch(() => undefined);
      await this.router.navigate(
        ['/prestamos'],
        open && { queryParams: { prestamo: open.loanId, linea: open.lineId } },
      );
    } finally {
      this.finding.set(false);
    }
  }

  /** Lo da de baja como pérdida desde la salida, con él marcado y el motivo ya elegido. */
  protected reportLost() {
    void this.router.navigate(['/inventario/salida'], {
      queryParams: { ejemplar: this.copy().id, motivo: 'LOSS' satisfies ExitReason },
    });
  }

  /** Pide el motivo para reportarlo dañado o darlo por reparado. */
  protected setCondition(condition: CopyCondition) {
    const library = this.library.current();
    if (!library) return;
    this.dialog
      .open(ConditionDialog, {
        closeLabel: 'Cerrar',
        context: { library, copyId: this.copy().id, condition } satisfies ConditionDialogData,
      })
      .closed$.subscribe((saved) => {
        if (saved) this.changed.emit();
      });
  }
}
