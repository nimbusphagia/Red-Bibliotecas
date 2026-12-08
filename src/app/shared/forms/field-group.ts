import { Component, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronRight } from '@ng-icons/lucide';

let nextId = 0;

/**
 * Un grupo de campos de un formulario: `<app-field-group title="Autoría" collapsible [open]="…">`.
 * Con `collapsible` lleva una cabecera que lo pliega (`toggled`) y, plegado,
 * muestra `summary` en una línea. Los campos plegados siguen en el DOM, solo
 * ocultos, así que no pierden su estado. Avisa con `entered` cuando el foco
 * entra a sus campos o llega a la cabecera con el teclado, para que quien lo
 * usa abra este y pliegue el anterior. Sin `collapsible`, solo los campos.
 */
@Component({
  selector: 'app-field-group',
  imports: [NgIcon],
  // `title` es un input; sin esto queda también como atributo y sale de tooltip.
  host: {
    class: 'flex flex-col gap-4',
    role: 'group',
    '[attr.title]': 'null',
    '[attr.aria-labelledby]': 'collapsible() ? headerId : null',
  },
  template: `
    @if (collapsible()) {
      <button
        type="button"
        [id]="headerId"
        class="-mx-1 flex min-w-0 items-center gap-2 rounded-sm px-1 text-start text-sm focus-ring"
        [attr.aria-expanded]="open()"
        [attr.aria-controls]="bodyId"
        (focus)="$any($event.target).matches(':focus-visible') && entered.emit()"
        (click)="toggled.emit()"
      >
        <ng-icon
          [svg]="icons.chevron"
          class="shrink-0 text-muted-foreground transition-transform"
          [class.rotate-90]="open()"
          aria-hidden="true"
        />
        <span class="shrink-0 font-medium">{{ title() }}</span>
        @if (!open() && summary()) {
          <span class="min-w-0 truncate text-muted-foreground">{{ summary() }}</span>
        }
      </button>
    }
    <div [id]="bodyId" [class.hidden]="collapsible() && !open()" (focusin)="entered.emit()">
      <ng-content />
    </div>
  `,
})
export class FieldGroup {
  readonly title = input.required<string>();
  readonly collapsible = input(false);
  readonly open = input(true);
  /** Lo que se ve junto al título con el grupo plegado. */
  readonly summary = input('');
  /** Se pulsó la cabecera. */
  readonly toggled = output();
  /** El foco entró al grupo. */
  readonly entered = output();

  protected readonly headerId = `field-group-${nextId++}`;
  protected readonly bodyId = `${this.headerId}-body`;
  protected readonly icons = { chevron: lucideChevronRight };
}
