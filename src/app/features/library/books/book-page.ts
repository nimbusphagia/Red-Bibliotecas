import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideChevronRight,
  lucideCircleAlert,
  lucideSearchX,
  lucideTag,
  lucideWrench,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { PageHeader } from '../../../layout/page-header';
import { names } from './book';
import { BookCopies } from './book-copies';
import { BookDetails } from './book-details';
import { BookService } from './book.service';

/**
 * Página de un libro (`libros/:id`). En la cabecera, las migas de vuelta a la
 * lista, el título con los autores y los avisos (si hay);
 * debajo, en una fila, la ficha (clasificación y detalles) y la tabla de
 * ejemplares.
 */
@Component({
  selector: 'app-book-page',
  imports: [
    BookCopies,
    BookDetails,
    HlmBadgeImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmSkeletonImports,
    NgIcon,
    PageHeader,
    RouterLink,
  ],
  // En fila ocupa el alto que queda (sobre el padding del layout, que se
  // mantiene): la ficha se ajusta a ese alto y los ejemplares hacen scroll
  // por dentro. Apilado, la página crece.
  host: { class: 'flex flex-1 flex-col gap-6 @4xl/main:min-h-0' },
  template: `
    <header class="flex flex-col gap-3">
      <nav aria-label="Migas de pan">
        <ol class="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
          <li>
            <a routerLink="/libros" class="transition-colors hover:text-foreground">Libros</a>
          </li>
          <li aria-hidden="true" class="flex"><ng-icon [svg]="icons.separator" /></li>
          <li class="min-w-0 truncate text-foreground" aria-current="page">
            {{ book.value()?.title ?? 'Libro' }}
          </li>
        </ol>
      </nav>
      <app-page-header [title]="book.value()?.title ?? 'Libro'" [description]="writers()" />

      @let loaded = book.value();
      @if (loaded && (loaded.damagedCopies || loaded.outdatedLabels)) {
        <ul class="flex flex-wrap gap-1.5" aria-label="Avisos">
          @if (loaded.damagedCopies) {
            <li>
              <span hlmBadge variant="destructive">
                <ng-icon [svg]="icons.damaged" aria-hidden="true" />
                {{ damaged() }}
              </span>
            </li>
          }
          @if (loaded.outdatedLabels) {
            <li>
              <span
                hlmBadge
                variant="outline"
                class="border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-500"
              >
                <ng-icon [svg]="icons.outdated" aria-hidden="true" />
                {{ outdated() }}
              </span>
            </li>
          }
        </ul>
      }
    </header>

    @if (notFound()) {
      <div hlmEmpty class="border">
        <div hlmEmptyHeader>
          <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.notFound" /></div>
          <div hlmEmptyTitle>Libro no encontrado</div>
          <div hlmEmptyDescription>Puede que el enlace esté mal o que el libro ya no exista.</div>
        </div>
      </div>
    } @else if (book.error()) {
      <div hlmEmpty role="alert" class="border">
        <div hlmEmptyHeader>
          <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.error" /></div>
          <div hlmEmptyTitle>No se pudo cargar el libro</div>
          <div hlmEmptyDescription>Revisa tu conexión e inténtalo de nuevo.</div>
        </div>
        <div hlmEmptyContent>
          <button hlmBtn type="button" variant="outline" (click)="book.reload()">Reintentar</button>
        </div>
      </div>
    } @else if (book.value(); as b) {
      <div [class]="columns">
        <app-book-details [book]="b" />

        <section
          aria-labelledby="copies-heading"
          class="flex min-h-0 flex-col overflow-hidden rounded-md border bg-card"
        >
          <h2 id="copies-heading" class="border-b px-4 py-2.5 text-base font-semibold">
            Ejemplares
            @if (b.copies !== null) {
              <span class="font-normal text-muted-foreground tabular-nums">({{ b.copies }})</span>
            }
          </h2>
          <app-book-copies [bookId]="b.id" [count]="b.copies" />
        </section>
      </div>
    } @else {
      <div role="status" aria-label="Cargando" [class]="columns">
        <div hlmSkeleton class="h-[34rem] w-full @4xl/main:h-auto"></div>
        <div hlmSkeleton class="h-[31rem] w-full @4xl/main:h-auto"></div>
      </div>
    }
  `,
})
export class BookPage {
  private readonly service = inject(BookService);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);

  /** `undefined` si el id de la URL no es válido: así no se pide nada. */
  private readonly id = computed(() => {
    const id = Number(this.params()?.get('id'));
    return Number.isInteger(id) && id > 0 ? id : undefined;
  });
  protected readonly book = resource({
    params: () => this.id(),
    loader: ({ params }) => this.service.detail(params),
  });
  protected readonly notFound = computed(() => {
    const error = this.book.error();
    return this.id() === undefined || (error instanceof HttpErrorResponse && error.status === 404);
  });

  /** Bajo el título; los demás colaboradores van en la ficha. */
  protected readonly writers = computed(() => {
    const writers = this.book.value()?.writers ?? [];
    return writers.length ? names(writers) : undefined;
  });
  protected readonly damaged = computed(() => {
    const n = this.book.value()?.damagedCopies ?? 0;
    return n === 1 ? '1 ejemplar dañado' : `${n} ejemplares dañados`;
  });
  protected readonly outdated = computed(() => {
    const n = this.book.value()?.outdatedLabels ?? 0;
    return n === 1 ? '1 tejuelo desactualizado' : `${n} tejuelos desactualizados`;
  });
  /** Detalles y ejemplares en una fila hasta abajo (apilados si no caben); la tabla, más ancha. */
  protected readonly columns =
    'grid gap-6 @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:grid-cols-[32rem_minmax(0,1fr)]';
  protected readonly icons = {
    separator: lucideChevronRight,
    damaged: lucideWrench,
    outdated: lucideTag,
    error: lucideCircleAlert,
    notFound: lucideSearchX,
  };
}
