import { Component, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';

/** Aviso grande en lugar del contenido, p. ej. sin resultados o no encontrado. */
@Component({
  selector: 'app-empty-state',
  imports: [HlmEmptyImports, NgIcon],
  // `title` es un input; sin esto queda también como atributo y sale de tooltip.
  host: { class: 'contents', '[attr.title]': 'null' },
  template: `
    <div hlmEmpty class="border">
      <div hlmEmptyHeader>
        <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icon()" /></div>
        <div hlmEmptyTitle>{{ title() }}</div>
        <div hlmEmptyDescription>{{ description() }}</div>
      </div>
    </div>
  `,
})
export class EmptyState {
  readonly icon = input.required<string>();
  readonly title = input.required<string>();
  readonly description = input.required<string>();
}

/** Como `EmptyState`, para cuando algo no cargó, con el botón para volver a pedirlo. */
@Component({
  selector: 'app-error-state',
  imports: [HlmButtonImports, HlmEmptyImports, NgIcon],
  // `title` es un input; sin esto queda también como atributo y sale de tooltip.
  host: { class: 'contents', '[attr.title]': 'null' },
  template: `
    <div hlmEmpty role="alert" class="border">
      <div hlmEmptyHeader>
        <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icon" /></div>
        <div hlmEmptyTitle>{{ title() }}</div>
        <div hlmEmptyDescription>Revisa tu conexión e inténtalo de nuevo.</div>
      </div>
      <div hlmEmptyContent>
        <button hlmBtn type="button" variant="outline" (click)="retry.emit()">Reintentar</button>
      </div>
    </div>
  `,
})
export class ErrorState {
  readonly title = input.required<string>();
  readonly retry = output<void>();
  protected readonly icon = lucideCircleAlert;
}
