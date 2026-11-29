import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowLeft, lucideCircleAlert, lucideSearchX } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { PageHeader } from '../../../layout/page-header';
import { BookCopies } from './book-copies';
import { BookDetails } from './book-details';
import { BookService } from './book.service';

/** Página de un libro (`libros/:id`): etiquetas, ficha y ejemplares. */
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
  host: { class: 'flex flex-col gap-6' },
  template: `
    <app-page-header [title]="book.value()?.title ?? 'Libro'">
      <a hlmBtn routerLink="/libros" variant="outline" class="ms-auto">
        <ng-icon [svg]="icons.back" />
        Libros
      </a>
    </app-page-header>

    @if (notFound()) {
      <div hlmEmpty class="-mt-2 border">
        <div hlmEmptyHeader>
          <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.notFound" /></div>
          <div hlmEmptyTitle>Libro no encontrado</div>
          <div hlmEmptyDescription>Puede que el enlace esté mal o que el libro ya no exista.</div>
        </div>
      </div>
    } @else if (book.error()) {
      <div hlmEmpty role="alert" class="-mt-2 border">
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
      <ul class="-mt-2 flex flex-wrap gap-1.5" aria-label="Etiquetas">
        <li>
          <span hlmBadge variant="outline">
            {{ b.shared ? 'Catálogo compartido' : 'De la institución' }}
          </span>
        </li>
        @for (t of b.tags; track t) {
          <li>
            <span hlmBadge variant="secondary">{{ t }}</span>
          </li>
        }
      </ul>

      <section aria-label="Ficha" class="@container/book rounded-md border bg-card">
        <app-book-details [book]="b" />
      </section>

      <section
        aria-labelledby="copies-title"
        class="@container/copies overflow-hidden rounded-md border bg-card"
      >
        <h2
          id="copies-title"
          class="border-b bg-muted px-4 py-2 text-sm font-medium text-muted-foreground"
        >
          Ejemplares
        </h2>
        <app-book-copies [bookId]="b.id" />
      </section>
    } @else {
      <div role="status" aria-label="Cargando" class="-mt-2 flex flex-col gap-6">
        <div class="flex gap-1.5">
          <div hlmSkeleton class="h-5 w-32"></div>
          <div hlmSkeleton class="h-5 w-16"></div>
        </div>
        <div hlmSkeleton class="h-48 w-full"></div>
        <div hlmSkeleton class="h-32 w-full"></div>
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
  protected readonly icons = {
    back: lucideArrowLeft,
    error: lucideCircleAlert,
    notFound: lucideSearchX,
  };
}
