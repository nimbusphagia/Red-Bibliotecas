import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronDown, lucideTag, lucideWrench } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { quoted, volumeName, type BookListItem } from './book';
import { BookCopies } from './book-copies';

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

/**
 * Fila de la lista de libros; toda la fila lleva al detalle. El botón de
 * ejemplares despliega su lista debajo.
 */
@Component({
  selector: 'app-book-item',
  imports: [BookCopies, HlmButtonImports, HlmItemImports, HlmTooltipImports, NgIcon, RouterLink],
  host: { class: 'contents' },
  template: `
    @let b = book();
    <!--
      Toda la fila lleva al detalle: el enlace del título se estira sobre ella.
      El botón de ejemplares queda por encima para que no lo tape.
    -->
    <div
      hlmItem
      size="sm"
      class="relative rounded-none px-4 py-3 hover:bg-muted has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring/50 has-[a:focus-visible]:ring-inset"
    >
      <div [class]="cols.row + ' w-full'">
        <span class="flex min-w-0 items-center gap-2">
          <a
            hlmItemTitle
            class="block w-auto min-w-0 truncate leading-5 outline-none after:absolute after:inset-0"
            [routerLink]="['/libros', b.id]"
          >
            {{ b.title }}
          </a>
          @if (b.damagedCopies) {
            <span class="relative flex shrink-0 text-destructive" [hlmTooltip]="damaged()">
              <ng-icon [svg]="icons.damaged" aria-hidden="true" />
              <span class="sr-only">{{ damaged() }}</span>
            </span>
          }
          @if (b.outdatedLabels) {
            <span
              class="relative flex shrink-0 text-amber-600 dark:text-amber-500"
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
        <span [class]="cols.copies">
          <button
            hlmBtn
            type="button"
            variant="ghost"
            size="sm"
            class="relative text-muted-foreground tabular-nums"
            [disabled]="!b.copies"
            [attr.aria-expanded]="open()"
            [attr.aria-controls]="panelId()"
            [attr.aria-label]="(open() ? 'Ocultar ' : 'Mostrar ') + copiesLabel()"
            (click)="open.set(!open())"
          >
            {{ b.copies ?? '—' }}
            <ng-icon
              [svg]="icons.expand"
              class="transition-transform"
              [class.rotate-180]="open()"
              aria-hidden="true"
            />
          </button>
        </span>
      </div>
    </div>
    @if (open()) {
      <app-book-copies [id]="panelId()" [bookId]="b.id" [count]="b.copies" />
    }
  `,
})
export class BookItem {
  readonly book = input.required<BookListItem>();

  protected readonly cols = BOOK_COLUMNS;
  protected readonly icons = {
    damaged: lucideWrench,
    outdated: lucideTag,
    expand: lucideChevronDown,
  };

  /** Muestra los ejemplares debajo de la fila. */
  protected readonly open = signal(false);
  protected readonly panelId = computed(() => `book-${this.book().id}-copies`);
  protected readonly copiesLabel = computed(() => {
    const n = this.book().copies ?? 0;
    return n === 1 ? '1 ejemplar' : `${n} ejemplares`;
  });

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
