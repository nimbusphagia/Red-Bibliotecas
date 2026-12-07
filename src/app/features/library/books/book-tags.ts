import { Component, input } from '@angular/core';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { hueBorder } from '../../../shared/ui/hues';

/**
 * Los descriptores de un libro, en un recuadro discontinuo como el de la ficha,
 * todos debajo del título; en fila, con scroll si no caben en lo que queda.
 */
@Component({
  selector: 'app-book-tags',
  imports: [HlmBadgeImports],
  // Una región con su título, como un <section>.
  host: {
    role: 'region',
    'aria-labelledby': 'tags-heading',
    class:
      'flex flex-col overflow-hidden rounded-sm border border-dashed border-foreground/25 @4xl/main:min-h-0',
  },
  template: `
    <div class="flex h-11 shrink-0 items-center px-4">
      <h2 id="tags-heading" class="text-sm font-medium text-muted-foreground">Descriptores</h2>
    </div>
    <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
    @if (tags().length) {
      <ul class="relative flex min-h-0 flex-wrap content-start gap-1.5 overflow-y-auto p-4">
        @for (tag of tags(); track tag) {
          <li>
            <span hlmBadge variant="outline" [class]="chip($index)">{{ tag }}</span>
          </li>
        }
      </ul>
    } @else {
      <p class="p-4 text-sm text-muted-foreground">Sin descriptores</p>
    }
  `,
})
export class BookTags {
  readonly tags = input.required<string[]>();

  /** Como las etiquetas de la lista de libros; el borde, de un tono de la paleta. */
  protected readonly chip = (i: number) => `h-6 px-2.5 font-normal ${hueBorder(i)}`;
}
