import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideTag, lucideWrench } from '@ng-icons/lucide';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { quoted, volumeName, type BookListItem } from './book';

/**
 * Columnas de la fila, compartidas con la cabecera de la lista para que
 * alineen. Título y ejemplares siempre; según el ancho, colaboradores (con la
 * serie debajo) y editorial (con la colección debajo). La de ejemplares tiene
 * ancho fijo: cada fila es su propia rejilla y con uno automático no
 * alinearían.
 */
export const BOOK_COLUMNS = {
  row: 'grid items-center gap-4 grid-cols-[minmax(0,1fr)_6rem] @xl/main:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_6rem] @3xl/main:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)_6rem]',
  author: 'hidden @xl/main:flex',
  publisher: 'hidden @3xl/main:flex',
  copies: 'text-right tabular-nums',
} as const;

/** «1 ejemplar dañado», «3 ejemplares dañados»... */
const copies = (n: number, one: string, many = one) =>
  n === 1 ? `1 ejemplar ${one}` : `${n} ejemplares ${many}`;

/** Fila de la lista de libros; toda la fila lleva al detalle. */
@Component({
  selector: 'app-book-item',
  imports: [HlmItemImports, HlmTooltipImports, NgIcon, RouterLink],
  host: { class: 'contents' },
  template: `
    @let b = book();
    <a hlmItem size="sm" class="rounded-none px-4 py-3" [routerLink]="['/libros', b.id]">
      <div [class]="cols.row + ' w-full'">
        <span class="flex min-w-0 items-center gap-2">
          <span hlmItemTitle class="block w-auto min-w-0 truncate leading-5">{{ b.title }}</span>
          @if (b.damagedCopies) {
            <span class="flex shrink-0 text-destructive" [hlmTooltip]="damaged()">
              <ng-icon [svg]="icons.damaged" aria-hidden="true" />
              <span class="sr-only">{{ damaged() }}</span>
            </span>
          }
          @if (b.outdatedLabels) {
            <span
              class="flex shrink-0 text-amber-600 dark:text-amber-500"
              [hlmTooltip]="outdated()"
            >
              <ng-icon [svg]="icons.outdated" aria-hidden="true" />
              <span class="sr-only">{{ outdated() }}</span>
            </span>
          }
        </span>
        <span [class]="cols.author + ' min-w-0 flex-col text-muted-foreground'">
          <!-- Los que no vienen en la lista se cuentan aparte para que el recorte no los oculte. -->
          <span class="flex min-w-0 gap-1" [title]="contributors()">
            <span class="truncate">{{ contributors() }}</span>
            @if (hiddenContributors()) {
              <span class="shrink-0">+{{ hiddenContributors() }}</span>
            }
          </span>
          @if (series()) {
            <span class="truncate text-sm">{{ series() }}</span>
          }
        </span>
        <span [class]="cols.publisher + ' min-w-0 flex-col text-muted-foreground'">
          <span class="truncate">{{ b.publisherName }}</span>
          @if (collection()) {
            <span class="truncate text-sm">{{ collection() }}</span>
          }
        </span>
        <span [class]="cols.copies + ' text-muted-foreground'">{{ b.copies }}</span>
      </div>
    </a>
  `,
})
export class BookItem {
  readonly book = input.required<BookListItem>();

  protected readonly cols = BOOK_COLUMNS;
  protected readonly icons = { damaged: lucideWrench, outdated: lucideTag };

  protected readonly contributors = computed(() => this.book().contributors.join(', '));
  protected readonly hiddenContributors = computed(
    () => this.book().contributorCount - this.book().contributors.length,
  );
  protected readonly collection = computed(() => {
    const c = this.book().collection;
    return c ? quoted(c.name) : '';
  });
  protected readonly series = computed(() => {
    const s = this.book().series;
    return s ? volumeName(s) : '';
  });
  protected readonly damaged = computed(() =>
    copies(this.book().damagedCopies, 'dañado', 'dañados'),
  );
  protected readonly outdated = computed(() =>
    copies(this.book().outdatedLabels, 'con el tejuelo desactualizado'),
  );
}
