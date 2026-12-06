import {
  Component,
  computed,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBrushCleaning,
  lucideCalendarCheck,
  lucideCalendarPlus,
  lucideGraduationCap,
  lucideIdCard,
  lucideNotebookPen,
  lucidePlus,
  lucideSearch,
  lucideStar,
  lucideUserCheck,
  lucideX,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { Session } from '../../../core/auth/session';
import { setBreadcrumbs, type Crumb } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { OptionSearch } from '../../../shared/forms/option-search';
import type { Option } from '../../../shared/models';
import { LoadMore } from '../../../shared/ui/load-more';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { StatusBadge, type Status } from '../../../shared/ui/status-badge';
import { debounced } from '../../../shared/utils/debounced';
import { formatLongDate } from '../../../shared/utils/date';
import { pagedList } from '../../../shared/utils/paged-list';
import { CopyTitle } from '../copies/copy-title';
import { COPY_LIST, COPY_ROW, GONE_COPY_ROW, SELECTED_COPY_ROW, shownLabel } from '../copies/copy';
import type { LabelCopy } from '../labels/label';
import { LabelService } from '../labels/label.service';
import { REPUTATIONS, type Visitor } from '../visitors/visitor';
import { VisitorService } from '../visitors/visitor.service';
import { WorkingLibrary } from '../working-library';

/** Días que dura un préstamo si no se cambia el vencimiento. */
const LOAN_DAYS = 14;

/** Fecha local como `YYYY-MM-DD`, el valor de un `<input type="date">`. */
const toDateInput = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Si se puede prestar: los prestados no; los dañados sí, pero avisa. */
const AVAILABILITY = {
  available: { label: 'Disponible', dot: 'bg-reliable' },
  damaged: {
    label: 'Dañado',
    description: 'Tiene un daño sin reparar',
    border: 'border-outdated/50',
    dot: 'bg-outdated',
  },
  onLoan: { label: 'Prestado', description: 'Está en otro préstamo', dot: 'bg-muted-foreground' },
} satisfies Record<string, Status>;
const availability = (c: LabelCopy): Status =>
  c.onLoan ? AVAILABILITY.onLoan : c.damaged ? AVAILABILITY.damaged : AVAILABILITY.available;

/**
 * Formulario de un préstamo nuevo (`prestamos/nuevo`): arriba, sus datos y los del visitante;
 * abajo, los ejemplares de la biblioteca y, al lado, los que se llevan.
 */
@Component({
  selector: 'app-new-loan-page',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmInputGroupImports,
    HlmSkeletonImports,
    HlmTextareaImports,
    HlmTooltipImports,
    CopyTitle,
    LoadMore,
    NgIcon,
    OptionSearch,
    PageHeader,
    RetryAlert,
    StatusBadge,
  ],
  // Hasta el borde inferior de la pantalla, como tejuelos: las listas llevan su propio scroll.
  host: { class: 'flex min-h-0 flex-1 flex-col gap-5 -mb-6 md:-mb-10' },
  template: `
    <app-page-header
      class="pt-2 md:pt-3 [&_p]:mt-1.5"
      title="Nuevo préstamo"
      description="Elige al visitante y los ejemplares que se lleva."
      [icon]="icons.add"
    />

    <div
      class="-mx-6 flex min-h-0 flex-1 flex-col gap-5 border-t bg-surface px-6 pt-7 pb-5 md:-mx-10 md:px-10"
    >
      <div class="grid shrink-0 gap-5 @3xl/main:grid-cols-2">
        <section aria-labelledby="loan-heading" [class]="card">
          <h2 id="loan-heading" [class]="heading">Préstamo</h2>
          <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
          <div class="grid gap-4 p-4 @lg:grid-cols-2">
            <dl class="contents">
              <div [class]="field">
                <span [class]="fieldIcon" aria-hidden="true"
                  ><ng-icon [svg]="icons.manager"
                /></span>
                <div class="min-w-0 text-sm">
                  <dt class="text-xs text-muted-foreground">Encargado</dt>
                  <dd class="truncate">{{ manager() }}</dd>
                </div>
              </div>
              <div [class]="field">
                <span [class]="fieldIcon" aria-hidden="true"
                  ><ng-icon [svg]="icons.created"
                /></span>
                <div class="min-w-0 text-sm">
                  <dt class="text-xs text-muted-foreground">Creación</dt>
                  <dd>{{ createdLabel }}</dd>
                </div>
              </div>
            </dl>
            <div hlmField class="gap-2 @lg:col-span-2">
              <label hlmFieldLabel for="loan-due" class="flex items-center gap-1.5">
                <ng-icon [svg]="icons.due" aria-hidden="true" />
                Vencimiento
              </label>
              <input
                #dueBox
                hlmInput
                id="loan-due"
                type="date"
                [min]="today"
                [value]="dueDate()"
                (input)="dueDate.set(dueBox.value)"
              />
            </div>
            <div hlmField class="gap-2 @lg:col-span-2">
              <label hlmFieldLabel for="loan-notes">Notas</label>
              <textarea
                #notesBox
                hlmTextarea
                id="loan-notes"
                rows="2"
                maxlength="500"
                placeholder="Opcional"
                class="min-h-16 resize-none"
                [value]="notes()"
                (input)="notes.set(notesBox.value)"
              ></textarea>
            </div>
          </div>
        </section>

        <section aria-labelledby="visitor-heading" [class]="card">
          <h2 id="visitor-heading" [class]="heading">Visitante</h2>
          <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
          <div class="flex flex-col gap-4 p-4">
            <app-option-search
              label="Nombre"
              [fetchOptions]="searchVisitors"
              [(value)]="visitorOption"
            />
            @if (visitor(); as v) {
              <dl class="grid gap-4 @lg:grid-cols-2">
                @for (f of visitorFields(); track f.label) {
                  <div [class]="field">
                    <span [class]="fieldIcon" aria-hidden="true"><ng-icon [svg]="f.icon" /></span>
                    <div class="min-w-0 text-sm">
                      <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
                      <dd class="truncate">{{ f.value }}</dd>
                    </div>
                  </div>
                }
              </dl>
            } @else {
              <p class="text-sm text-muted-foreground">
                Busca al visitante por su nombre para ver su rol, grado y reputación.
              </p>
            }
          </div>
        </section>
      </div>

      <div class="flex min-h-0 flex-1 flex-col gap-5 @4xl/main:min-h-80 @4xl/main:flex-row">
        <section
          aria-label="Ejemplares"
          class="@container flex min-h-80 min-w-0 flex-1 flex-col rounded-md border bg-card @4xl/main:min-h-0"
        >
          <header class="flex shrink-0 px-4 py-3">
            <div hlmInputGroup class="h-8 w-full @2xl:w-96">
              <input
                #searchBox
                hlmInputGroupInput
                class="h-8"
                type="search"
                aria-label="Buscar ejemplares"
                placeholder="Buscar por título o tejuelo..."
                [value]="search()"
                (input)="search.set(searchBox.value)"
              />
              <div hlmInputGroupAddon>
                <ng-icon [svg]="icons.search" />
              </div>
            </div>
          </header>
          <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
          <!-- Solo la lista hace scroll; relative para que los sr-only de las filas no estiren la página. -->
          <div class="relative min-h-0 flex-1 overflow-y-auto">
            @if (copies.error()) {
              <app-retry-alert
                class="p-3"
                message="No se pudieron cargar los ejemplares"
                (retry)="copies.reload()"
              />
            } @else if (!copies.loaded()) {
              <ul role="status" aria-label="Cargando ejemplares" [class]="list">
                @for (i of placeholders; track i) {
                  <li [class]="row">
                    <div hlmSkeleton class="size-4 rounded-sm"></div>
                    <div class="flex min-w-0 flex-col items-start gap-0.5">
                      <div hlmSkeleton class="h-4 w-40"></div>
                      <div hlmSkeleton class="h-3 w-24"></div>
                    </div>
                    <div hlmSkeleton class="h-5 w-20 rounded-md"></div>
                  </li>
                }
              </ul>
            } @else if (copies.items().length) {
              <!-- Con otra búsqueda en camino se ven los resultados anteriores, atenuados. -->
              <ul
                aria-label="Ejemplares de la biblioteca"
                class="transition-opacity"
                [class]="list + (copies.isLoading() ? ' opacity-50 delay-200' : ' delay-0')"
                [attr.aria-busy]="copies.isLoading()"
              >
                @for (c of copies.items(); track c.id) {
                  @let checked = selected().has(c.id);
                  <li [class]="c.onLoan ? goneRow : checked ? selectedRow : row">
                    <input
                      type="checkbox"
                      class="size-4 cursor-pointer rounded-sm accent-primary focus-ring disabled:cursor-not-allowed"
                      [attr.aria-label]="'Seleccionar #' + c.id"
                      [checked]="checked"
                      [disabled]="c.onLoan"
                      (change)="toggle(c)"
                    />
                    <app-copy-title
                      [bookId]="c.bookId"
                      [title]="c.bookTitle"
                      [label]="shownLabel(c)"
                      [isbn]="c.isbn"
                      [highlight]="c.id"
                      [from]="from"
                    >
                      <span
                        hlmBadge
                        variant="outline"
                        class="shrink-0 px-1.5 font-normal text-muted-foreground tabular-nums"
                        >#{{ c.id }}</span
                      >
                    </app-copy-title>
                    <app-status-badge name="Estado" [status]="availability(c)" />
                  </li>
                }
                @if (copies.hasMore()) {
                  <li class="col-span-full">
                    <app-load-more #end [list]="copies" />
                  </li>
                }
              </ul>
            } @else {
              <p class="p-3 text-sm text-muted-foreground">
                {{
                  query()
                    ? 'Ningún ejemplar coincide con la búsqueda.'
                    : 'No hay ejemplares en la biblioteca.'
                }}
              </p>
            }
          </div>
        </section>

        <!-- Al lado, si hay ancho; si no, debajo de la lista. -->
        <section
          aria-labelledby="selected-heading"
          class="flex max-h-[min(24rem,40dvh)] shrink-0 flex-col rounded-md border bg-card @4xl/main:max-h-none @4xl/main:w-104 @5xl/main:w-128"
        >
          <header class="flex shrink-0 items-center gap-2 px-4 py-3">
            <h2 id="selected-heading" class="font-medium">Seleccionados</h2>
            <span class="text-sm text-muted-foreground tabular-nums">{{ selected().size }}</span>
            @if (selected().size) {
              <button
                hlmBtn
                type="button"
                variant="ghost"
                size="icon-sm"
                class="ms-auto size-7"
                aria-label="Limpiar"
                hlmTooltip="Limpiar"
                (click)="clearSelection()"
              >
                <ng-icon [svg]="icons.clear" />
              </button>
            }
          </header>
          <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
          @if (selectedCopies().length) {
            <ul
              class="relative flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3"
              aria-label="Ejemplares seleccionados"
            >
              @for (c of selectedCopies(); track c.id) {
                <li
                  class="flex items-center gap-2 rounded-md border bg-muted/10 py-1.5 ps-3 pe-1 text-sm"
                >
                  <app-copy-title
                    class="flex-1"
                    [bookId]="c.bookId"
                    [title]="c.bookTitle"
                    [label]="shownLabel(c)"
                    [isbn]="c.isbn"
                    [highlight]="c.id"
                    [from]="from"
                  >
                    <span
                      hlmBadge
                      variant="outline"
                      class="shrink-0 px-1.5 font-normal text-muted-foreground tabular-nums"
                      >#{{ c.id }}</span
                    >
                  </app-copy-title>
                  <button
                    hlmBtn
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    class="size-7 shrink-0"
                    [attr.aria-label]="'Quitar #' + c.id"
                    (click)="toggle(c)"
                  >
                    <ng-icon [svg]="icons.remove" aria-hidden="true" />
                  </button>
                </li>
              }
            </ul>
          } @else {
            <p
              class="flex flex-1 items-center justify-center px-4 py-6 text-center text-sm text-muted-foreground"
            >
              Marca los ejemplares que se lleva el visitante.
            </p>
          }
          <!-- Todavía no hace nada. El tooltip va fuera para que salga también desactivado. -->
          <footer class="flex shrink-0 border-t px-4 py-3">
            <span class="flex flex-1" [hlmTooltip]="missing()">
              <button hlmBtn type="button" size="sm" class="flex-1" [disabled]="!!missing()">
                <ng-icon [svg]="icons.register" strokeWidth="2.75" />
                Registrar préstamo
              </button>
            </span>
          </footer>
        </section>
      </div>
    </div>
  `,
})
export class NewLoanPage {
  private readonly labels = inject(LabelService);
  private readonly visitors = inject(VisitorService);
  private readonly library = inject(WorkingLibrary);
  private readonly session = inject(Session);

  /** Quien lo registra: la cuenta con sesión. */
  protected readonly manager = computed(() => this.session.account()?.fullName ?? '');
  private readonly now = new Date();
  protected readonly today = toDateInput(this.now);
  protected readonly createdLabel = formatLongDate(this.now.toISOString());
  protected readonly dueDate = signal(
    toDateInput(
      new Date(this.now.getFullYear(), this.now.getMonth(), this.now.getDate() + LOAN_DAYS),
    ),
  );
  protected readonly notes = signal('');

  /** Los de la última búsqueda, por id: la opción elegida trae solo nombre y rol. */
  private readonly found = new Map<number, Visitor>();
  protected readonly searchVisitors = async (search: string): Promise<Option[]> => {
    const page = await this.visitors.list({ search, limit: 10, offset: 0 });
    for (const v of page.items) this.found.set(v.id, v);
    return page.items.map((v) => ({ id: v.id, label: v.name, detail: v.role.label }));
  };
  protected readonly visitorOption = signal<Option | null>(null);
  protected readonly visitor = computed(() => {
    const option = this.visitorOption();
    return option ? this.found.get(option.id) : undefined;
  });
  protected readonly visitorFields = computed(() => {
    const v = this.visitor();
    if (!v) return [];
    return [
      { label: 'Rol', value: v.role.label, icon: lucideIdCard },
      { label: 'Grado', value: v.grade?.label ?? '—', icon: lucideGraduationCap },
      { label: 'Reputación', value: REPUTATIONS[v.reputation].label, icon: lucideStar },
    ];
  });

  protected readonly search = signal('');
  private readonly typed = debounced(computed(() => this.search().trim()));
  /** Al vaciarla no espera a la pausa. */
  protected readonly query = computed(() => (this.search().trim() ? this.typed() : ''));
  private readonly end = viewChild('end', { read: ElementRef<HTMLElement> });
  /** Todos los del inventario, sin importar el tejuelo. */
  protected readonly copies = pagedList({
    criteria: () => {
      const library = this.library.current();
      return library && { library, search: this.query() };
    },
    load: (params) => this.labels.copies(params),
    end: this.end,
    keep: (previous, next) => previous.library === next.library,
  });

  /** Los marcados, por id, en el orden en que se marcaron; al cambiar de biblioteca, ninguno. */
  protected readonly selected = linkedSignal<unknown, ReadonlyMap<number, LabelCopy>>({
    source: this.library.current,
    computation: () => new Map(),
  });
  protected readonly selectedCopies = computed(() => [...this.selected().values()]);

  /** Lo que falta para registrarlo, en el tooltip del botón; vacío si está todo. */
  protected readonly missing = computed(() => {
    if (!this.visitor()) return 'Elige al visitante';
    if (!this.dueDate() || this.dueDate() < this.today) return 'Elige un vencimiento desde hoy';
    if (!this.selected().size) return 'Marca al menos un ejemplar';
    return '';
  });

  /** Las migas que la página del libro pone delante: vuelven aquí. */
  protected readonly from: Crumb[] = [
    { label: 'Préstamos', link: '/prestamos', icon: lucideNotebookPen },
    { label: 'Nuevo', link: '/prestamos/nuevo', icon: lucidePlus },
  ];
  protected readonly shownLabel = shownLabel;
  protected readonly availability = availability;
  protected readonly placeholders = [1, 2, 3];
  /** Como en tejuelos: casilla, título (con el número; tejuelo debajo) y si se puede prestar. */
  protected readonly list = `${COPY_LIST} grid-cols-[auto_minmax(0,1fr)_auto] content-start gap-x-4`;
  protected readonly row = COPY_ROW;
  protected readonly selectedRow = SELECTED_COPY_ROW;
  protected readonly goneRow = GONE_COPY_ROW;
  protected readonly card = '@container flex flex-col rounded-md border bg-card';
  protected readonly heading =
    'flex h-11 shrink-0 items-center px-4 text-sm font-medium text-muted-foreground';
  protected readonly field = 'flex min-w-0 items-center gap-2.5';
  protected readonly fieldIcon =
    'flex size-8 shrink-0 items-center justify-center rounded-full border';
  protected readonly icons = {
    add: lucidePlus,
    manager: lucideUserCheck,
    created: lucideCalendarPlus,
    due: lucideCalendarCheck,
    register: lucideNotebookPen,
    search: lucideSearch,
    remove: lucideX,
    clear: lucideBrushCleaning,
  };

  constructor() {
    setBreadcrumbs(() => [this.from[0], { label: 'Nuevo', icon: lucidePlus }]);
  }

  protected toggle(copy: LabelCopy) {
    this.selected.update((map) => {
      const next = new Map(map);
      if (!next.delete(copy.id)) next.set(copy.id, copy);
      return next;
    });
  }

  protected clearSelection() {
    this.selected.set(new Map());
  }
}
