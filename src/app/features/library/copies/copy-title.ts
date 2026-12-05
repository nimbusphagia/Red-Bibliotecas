import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LabelText } from '../books/label-text';

/** Título del libro de un ejemplar, que lleva a su página, con el tejuelo debajo. */
@Component({
  selector: 'app-copy-title',
  imports: [LabelText, RouterLink],
  host: { class: 'flex min-w-0 flex-col items-start gap-0.5' },
  template: `
    <a
      class="max-w-full rounded-sm break-words focus-ring hover:underline"
      [routerLink]="['/libros', bookId()]"
      [queryParams]="highlight() ? { ejemplar: highlight() } : null"
    >
      {{ title() ?? 'Libro' }}
    </a>
    <span class="max-w-full truncate text-xs text-muted-foreground" title="Tejuelo">
      @if (label(); as text) {
        <app-label-text [text]="text" />
      } @else {
        ---
      }
    </span>
  `,
})
export class CopyTitle {
  readonly bookId = input.required<number>();
  readonly title = input.required<string | null>();
  readonly label = input.required<string | null>();
  /** El ejemplar a resaltar en la página del libro. */
  readonly highlight = input<number>();
}
