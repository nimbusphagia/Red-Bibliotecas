import { Component, computed, inject, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { submit } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { lucideBook, lucideLibrary, lucidePencil } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { ErrorState } from '../../../shared/ui/empty-state';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { originCrumbs, setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { WorkingLibrary } from '../working-library';
import { BookFields, bookError, bookForm } from './book-fields';
import { BookService } from './book.service';
import { labelError } from './label-pattern';
import { LabelPatternFields, labelPatternForm } from './label-pattern-fields';
import { LabelText } from './label-text';

/**
 * Edición de un libro (`libros/:id/editar`): detalles, clasificación,
 * descriptores y su patrón de tejuelo en la biblioteca de trabajo. Los datos
 * del libro solo se pueden cambiar si es de la institución (no del catálogo
 * compartido); el tejuelo, siempre. Guarda primero el libro y después el
 * tejuelo, y vuelve a la página del libro.
 */
@Component({
  selector: 'app-book-edit-page',
  imports: [
    BookFields,
    ErrorState,
    RetryAlert,
    HlmButtonImports,
    HlmSkeletonImports,
    LabelPatternFields,
    LabelText,
    PageHeader,
    RouterLink,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <app-page-header title="Editar libro" [description]="data.value()?.form?.title">
      <div class="ms-auto flex items-center gap-2">
        <a hlmBtn variant="outline" size="sm" [routerLink]="bookLink()" [state]="{ from: origin }"
          >Cancelar</a
        >
        <button
          hlmBtn
          type="submit"
          size="sm"
          form="book-edit"
          [disabled]="!data.hasValue() || saving() || !changed()"
        >
          {{ saving() ? 'Guardando…' : 'Guardar' }}
        </button>
      </div>
    </app-page-header>

    @if (saveError(); as message) {
      <p
        role="alert"
        class="rounded-md border border-destructive/40 px-4 py-3 text-sm text-destructive"
      >
        {{ message }}
      </p>
    }

    @if (data.error()) {
      <app-error-state title="No se pudo cargar el libro" (retry)="data.reload()" />
    } @else if (data.hasValue()) {
      <form id="book-edit" novalidate (submit)="$event.preventDefault(); save()">
        <app-book-fields [book]="book" [locked]="shared()">
          <section [class]="card" aria-labelledby="edit-label">
            <div class="flex items-center justify-between gap-4 px-4 py-3.5">
              <h2 id="edit-label" class="text-base font-medium">Patrón de tejuelo</h2>
              @if (label.value(); as l) {
                <span class="text-sm text-muted-foreground">
                  <span class="sr-only"
                    >{{ l.existing ? 'Tejuelo actual' : 'Tejuelo sugerido' }}:</span
                  >
                  <app-label-text [text]="l.text" />
                </span>
              }
            </div>
            <div [class]="divider" aria-hidden="true"></div>
            @if (label.error()) {
              <app-retry-alert
                class="p-4"
                message="No se pudo cargar el tejuelo"
                (retry)="label.reload()"
              />
            } @else if (label.value(); as l) {
              <app-label-pattern-fields
                class="p-4"
                idPrefix="edit-label"
                [pattern]="l"
                [form]="labelForm"
                [libraryName]="libraryName()"
              />
            } @else {
              <div
                role="status"
                aria-label="Cargando tejuelo"
                class="grid gap-5 p-4 sm:grid-cols-2"
              >
                <div hlmSkeleton class="h-9"></div>
                <div hlmSkeleton class="h-9"></div>
              </div>
            }
          </section>
        </app-book-fields>
      </form>
    } @else {
      <div role="status" aria-label="Cargando" [class]="columns">
        <div hlmSkeleton class="h-[36rem]"></div>
        <div class="flex flex-col gap-8">
          <div hlmSkeleton class="h-48"></div>
          <div hlmSkeleton class="h-32"></div>
          <div hlmSkeleton class="h-48"></div>
        </div>
      </div>
    }
  `,
})
export class BookEditPage {
  private readonly service = inject(BookService);
  private readonly library = inject(WorkingLibrary);
  private readonly router = inject(Router);
  /** De dónde se llegó al libro; vuelve con él al cancelar o guardar. */
  protected readonly origin = originCrumbs([
    { label: 'Libros', link: '/libros', icon: lucideLibrary },
  ]);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);

  private readonly id = computed(() => {
    const id = Number(this.params()?.get('id'));
    return Number.isInteger(id) && id > 0 ? id : undefined;
  });
  protected readonly bookLink = computed(() => ['/libros', this.id()]);

  protected readonly data = resource({
    params: () => this.id(),
    loader: ({ params }) => this.service.editable(params),
  });
  protected readonly shared = computed(() => this.data.value()?.shared ?? false);

  protected readonly book = bookForm(() => this.data.value()?.form);
  private readonly bookChanged = computed(() => this.data.hasValue() && this.book.changed());

  // Tejuelo

  protected readonly label = resource({
    params: () => {
      const id = this.id();
      const library = this.library.current();
      return id && library ? { id, library } : undefined;
    },
    loader: ({ params }) => this.service.labelPattern(params.id, params.library),
  });
  protected readonly libraryName = computed(() => this.library.current()?.name ?? '');
  protected readonly labelForm = labelPatternForm(() =>
    this.label.hasValue() ? this.label.value() : undefined,
  );

  // Guardar

  protected readonly changed = computed(
    () => this.bookChanged() || this.labelForm.action() !== null,
  );
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  constructor() {
    setBreadcrumbs(() => [
      ...this.origin,
      {
        label: this.data.value()?.form.title ?? 'Libro',
        link: `/libros/${this.id()}`,
        icon: lucideBook,
      },
      { label: 'Editar', icon: lucidePencil },
    ]);
  }

  protected save() {
    if (!this.labelForm.submit() || this.saving()) return;
    void submit(this.book.form, async () => {
      const id = this.id();
      const library = this.library.current();
      if (id === undefined) return undefined;
      this.saving.set(true);
      this.saveError.set(null);
      try {
        if (!this.shared() && this.bookChanged()) {
          try {
            await this.service.update(id, this.book.model());
          } catch (error) {
            this.saveError.set(bookError(error));
            return undefined;
          }
        }
        const action = this.labelForm.action();
        if (action && library) {
          try {
            const { parts, reason } = this.labelForm.request(action);
            await this.service.saveLabel(id, library, parts, reason);
          } catch (error) {
            // Lo del libro ya quedó guardado (si había cambios).
            const prefix =
              !this.shared() && this.bookChanged()
                ? 'Se guardó el libro, pero no el tejuelo: '
                : 'No se pudo guardar el tejuelo: ';
            this.saveError.set(prefix + labelError(error));
            return undefined;
          }
        }
        await this.router.navigate(['/libros', id], { state: { from: this.origin } });
      } finally {
        this.saving.set(false);
      }
      return undefined;
    });
  }

  protected readonly columns =
    'grid items-start gap-8 @4xl/main:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]';
  protected readonly card = 'flex flex-col rounded-md border bg-card';
  protected readonly divider = 'mx-4 h-px shrink-0 bg-border';
}
