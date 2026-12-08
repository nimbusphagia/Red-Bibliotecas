import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBookPlus,
  lucideClipboardClock,
  lucidePackageOpen,
  lucidePackagePlus,
  lucideTrash2,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { EmptyState } from '../../../shared/ui/empty-state';
import { plural } from '../../../shared/utils/plural';
import type { EntryReason } from '../books/book';
import { BookDetails } from '../books/book-details';
import { BookItem } from '../books/book-item';
import { BookTags } from '../books/book-tags';
import { REASONS } from '../books/copy-entry-fields';
import { LabelText } from '../books/label-text';
import { toPreview } from '../books/new-book-page';
import { EntryDraft, type EntryBook, labelText } from './entry-draft';

/**
 * Registrar una entrada (`inventario/entrada`): a la izquierda, los libros que se registran
 * (cada uno en `inventario/entrada/nuevo`, con sus ejemplares y su tejuelo), como en la lista
 * de libros; a la derecha, la ficha del elegido. Todos entran juntos, con un mismo motivo.
 *
 * Temporal: la entrada vive en el navegador (`EntryDraft`) y aún no se guarda en SpringLMS.
 */
@Component({
  selector: 'app-stock-entry-page',
  imports: [
    BookDetails,
    BookItem,
    BookTags,
    EmptyState,
    HlmButtonImports,
    HlmNativeSelectImports,
    HlmTooltipImports,
    LabelText,
    NgIcon,
    PageHeader,
    RouterLink,
  ],
  // Como Salida: hasta el borde inferior de la pantalla y cada lado con su propio scroll.
  host: { class: 'flex min-h-0 flex-1 flex-col gap-5 -mb-6 md:-mb-10' },
  template: `
    <app-page-header
      class="pt-2 md:pt-3 [&_p]:mt-1.5"
      title="Entrada"
      description="Registra los libros que entran al inventario y, al final, regístralos juntos."
      [icon]="icons.entry"
    />

    <div
      class="-mx-6 grid min-h-0 flex-1 gap-5 border-t bg-surface px-6 pt-7 pb-5 md:-mx-10 md:px-10 @4xl/main:grid-cols-2 @4xl/main:grid-rows-[minmax(0,1fr)]"
    >
      <section
        aria-labelledby="entry-heading"
        class="flex min-h-0 min-w-0 flex-col rounded-md border bg-card"
      >
        <header class="flex shrink-0 items-center gap-2 px-4 py-3">
          <h2 id="entry-heading" class="font-medium">Libros</h2>
          <span class="text-sm text-muted-foreground tabular-nums">{{ books().length }}</span>
          <a
            hlmBtn
            variant="outline"
            size="sm"
            class="ms-auto"
            routerLink="/inventario/entrada/nuevo"
          >
            <ng-icon [svg]="icons.add" />
            Registrar libro
          </a>
        </header>
        <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>

        @if (books().length) {
          <ul
            class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3"
            aria-label="Libros de la entrada"
          >
            @for (entry of items(); track entry.key) {
              <!-- El título elige el libro, en vez de llevar a su página. -->
              <li class="flex flex-col">
                <app-book-item
                  [pickable]="true"
                  [book]="entry.item"
                  [selected]="entry.key === draft.selected()"
                  (picked)="draft.selected.set(entry.key)"
                />
              </li>
            }
          </ul>
        } @else {
          <div class="flex flex-1 items-center justify-center p-6">
            <app-empty-state
              title="Aún no hay libros"
              description="Registra los libros que entran: cada uno con sus ejemplares, su estante y su tejuelo."
              [icon]="icons.empty"
            />
          </div>
        }

        @if (notice(); as message) {
          <p role="status" class="border-t px-4 py-2 text-sm">{{ message }}</p>
        }
        <footer class="flex shrink-0 flex-wrap items-center gap-2 border-t px-4 py-3">
          <label for="entry-reason" class="text-sm text-muted-foreground">Motivo</label>
          <hlm-native-select
            class="w-36"
            size="sm"
            selectId="entry-reason"
            [value]="reason()"
            (valueChange)="reason.set($any($event))"
          >
            @for (r of reasons; track r.value) {
              <option hlmNativeSelectOption [value]="r.value" [selected]="r.value === reason()">
                {{ r.label }}
              </option>
            }
          </hlm-native-select>
          <p class="ms-auto text-sm text-muted-foreground tabular-nums">{{ summary() }}</p>
          <button
            hlmBtn
            type="button"
            variant="outline"
            size="sm"
            [disabled]="!books().length"
            (click)="clear()"
          >
            Limpiar
          </button>
          <button hlmBtn type="button" size="sm" [disabled]="!books().length" (click)="register()">
            <ng-icon [svg]="icons.entry" strokeWidth="2.75" />
            Registrar entrada
          </button>
        </footer>
      </section>

      <!-- La ficha del elegido, como en la página del libro, con lo que entra de él. -->
      <section
        aria-label="Libro elegido"
        class="flex min-h-0 min-w-0 flex-col gap-5 @4xl/main:overflow-y-auto"
      >
        @if (selected(); as entry) {
          <div
            class="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border bg-card px-4 py-3 text-sm"
          >
            <span>
              <span class="text-muted-foreground">Ejemplares</span>
              <span class="ms-1.5 font-medium tabular-nums">{{ entry.copies }}</span>
            </span>
            <span>
              <span class="text-muted-foreground">Estante</span>
              <span class="ms-1.5 font-medium">{{ entry.shelfName || '—' }}</span>
            </span>
            <span class="flex items-center">
              <span class="text-muted-foreground">Tejuelo</span>
              <app-label-text class="ms-1.5 font-medium" [text]="labelText(entry.label)" />
            </span>
            <button
              hlmBtn
              type="button"
              variant="ghost"
              size="icon-sm"
              class="ms-auto size-7 text-muted-foreground"
              aria-label="Quitar de la entrada"
              hlmTooltip="Quitar de la entrada"
              (click)="draft.remove(entry.key)"
            >
              <ng-icon [svg]="icons.remove" />
            </button>
          </div>
          <app-book-details [book]="entry.item" [linked]="false" />
          <app-book-tags [tags]="entry.item.tags" />
        } @else {
          <div class="flex flex-1 items-center justify-center rounded-md border border-dashed p-6">
            <p class="text-sm text-muted-foreground">
              Elige un libro de la lista para ver sus datos.
            </p>
          </div>
        }
      </section>
    </div>
  `,
})
export class StockEntryPage {
  protected readonly draft = inject(EntryDraft);

  protected readonly books = this.draft.books;
  /** Cada libro como en la lista de libros, con los ejemplares que entran. */
  protected readonly items = computed(() =>
    this.books().map((entry) => ({ ...entry, item: this.toItem(entry) })),
  );
  protected readonly selected = computed(() =>
    this.items().find((entry) => entry.key === this.draft.selected()),
  );

  protected readonly reasons = REASONS;
  protected readonly reason = signal<EntryReason>('PURCHASE');
  protected readonly notice = signal<string | null>(null);
  protected readonly labelText = labelText;

  protected readonly summary = computed(() => {
    const books = this.books();
    const copies = books.reduce((sum, b) => sum + b.copies, 0);
    return `${plural(books.length, 'libro', 'libros')} · ${plural(copies, 'ejemplar', 'ejemplares')}`;
  });

  protected readonly icons = {
    entry: lucidePackagePlus,
    add: lucideBookPlus,
    empty: lucidePackageOpen,
    remove: lucideTrash2,
  };

  constructor() {
    setBreadcrumbs(() => [
      { label: 'Movimientos', link: '/inventario', icon: lucideClipboardClock },
      { label: 'Entrada', icon: lucidePackagePlus },
    ]);
  }

  protected clear() {
    this.draft.clear();
    this.notice.set(null);
  }

  /** Temporal: aún no se guarda. */
  protected register() {
    this.notice.set('Vista previa: la entrada aún no se guarda en SpringLMS.');
  }

  private toItem(entry: EntryBook) {
    return { ...toPreview(entry.book), id: entry.key, copies: entry.copies };
  }
}
