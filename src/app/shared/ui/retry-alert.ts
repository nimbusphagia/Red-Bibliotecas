import { Component, input, output } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';

/** Aviso en línea de que algo no cargó, con el botón para volver a pedirlo. */
@Component({
  selector: 'app-retry-alert',
  imports: [HlmButtonImports],
  host: { role: 'alert', class: 'flex items-center gap-3 text-sm text-muted-foreground' },
  template: `
    {{ message() }}
    <button hlmBtn type="button" variant="outline" size="sm" (click)="retry.emit()">
      Reintentar
    </button>
  `,
})
export class RetryAlert {
  readonly message = input.required<string>();
  readonly retry = output<void>();
}
