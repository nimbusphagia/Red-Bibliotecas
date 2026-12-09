import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  linkedSignal,
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideCalendarCheck,
  lucideCalendarPlus,
  lucideGraduationCap,
  lucideHammer,
  lucideIdCard,
  lucideNotebookPen,
  lucidePlus,
  lucideSearch,
  lucideSearchX,
  lucideStar,
  lucideStickyNote,
  lucideUser,
  lucideUserCheck,
  lucideX,
} from '@ng-icons/lucide';
import { EmptyState } from '../../../shared/ui/empty-state';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { Session } from '../../../core/auth/session';
import { setBreadcrumbs, type Crumb } from '../../../layout/breadcrumbs';
import { hue } from '../../../shared/ui/hues';
import { QuickFilter } from '../../../shared/forms/quick-filter';
import { saver } from '../../../shared/forms/saver';
import type { Option } from '../../../shared/models';
import { LoadMore } from '../../../shared/ui/load-more';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { StatusBadge, type Status } from '../../../shared/ui/status-badge';
import { debounced } from '../../../shared/utils/debounced';
import { matching } from '../../../shared/utils/matching';
import { formatLongDate } from '../../../shared/utils/date';
import { pagedList } from '../../../shared/utils/paged-list';
import { CopyTitle } from '../copies/copy-title';
import { COPY_LIST, COPY_ROW, SELECTED_COPY_ROW, shownLabel } from '../copies/copy';
import { LABEL_STATUSES, type LabelCopy } from '../labels/label';
import { LabelService } from '../labels/label.service';
import { ShelfService } from '../shelves/shelf.service';
import { REPUTATIONS, type LoanAllowance, type Visitor } from '../visitors/visitor';
import { VisitorService } from '../visitors/visitor.service';
import { WorkingLibrary } from '../working-library';
import { newLoanError } from './loan';
import { LoanService } from './loan.service';
import { NoteDialog, type NoteDialogData } from './note-dialog';
import { VisitorSearchDialog } from './visitor-search-dialog';

/** Días que dura un préstamo: el vencimiento se calcula, no se elige. */
const LOAN_DAYS = 14;

/** Como los estados del tejuelo: en un badge o, donde no cabe, en un icono de su color. */
type Warning = Status & { icon: string; color: string };
const DAMAGED: Warning = {
  label: 'Dañado',
  description: 'Tiene un daño sin reparar',
  border: 'border-damaged/50',
  dot: 'bg-damaged',
  // El de los dañados en las cifras del catálogo.
  icon: lucideHammer,
  color: 'text-damaged',
};
/**
 * Solo lo que hay que ver antes de prestarlo: si está dañado o si su tejuelo está
 * desactualizado (se puede, pero avisa). Los demás, sin nada.
 */
const warnings = (c: LabelCopy): Warning[] => [
  ...(c.damaged ? [DAMAGED] : []),
  ...(c.label.state === 'OUTDATED' ? [LABEL_STATUSES.OUTDATED] : []),
];

/**
 * Formulario de un préstamo nuevo (`prestamos/nuevo`): arriba, sus datos y los del visitante;
 * abajo, los ejemplares de la biblioteca y, al lado, los que se llevan.
 */
@Component({
  selector: 'app-new-loan-page',
  imports: [
    EmptyState,
    HlmBadgeImports,
    HlmButtonImports,
    HlmInputGroupImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    CopyTitle,
    QuickFilter,
    LoadMore,
    NgIcon,
    RetryAlert,
    StatusBadge,
  ],
  // Hasta el borde inferior de la pantalla, como tejuelos: las listas llevan su propio scroll.
  host: { class: 'flex min-h-0 flex-1 flex-col gap-5 -mb-6 md:-mb-10' },
  template: `
    <!-- Sin cabecera: el nombre ya está en las migas. -->
    <h1 class="sr-only">Nuevo préstamo</h1>

    <!-- El fondo va de borde a borde, como en la página de un visitante. -->
    <div
      class="-mx-6 -mt-2 flex min-h-0 flex-1 flex-col gap-5 bg-surface px-6 py-5 md:-mx-10 md:-mt-3 md:px-10"
    >
      <div class="grid shrink-0 gap-5 @3xl/main:grid-cols-2">
        <section aria-labelledby="visitor-heading" [class]="card">
          <header class="flex h-11 shrink-0 items-center px-4">
            <h2 id="visitor-heading" class="text-sm font-medium text-muted-foreground">
              Visitante
            </h2>
            <!-- Cuántos más puede llevarse; sin visitante, o si no se pudo saber, nada. -->
            @if (allowance(); as a) {
              <span
                hlmBadge
                variant="outline"
                class="ms-3 gap-1.5 font-normal text-muted-foreground"
                [class]="a.left ? '' : 'border-damaged/50'"
                [hlmTooltip]="allowanceHint(a)"
              >
                <span
                  class="size-1.5 shrink-0 rounded-full"
                  [class]="a.left ? 'bg-reliable' : 'bg-damaged'"
                  aria-hidden="true"
                ></span>
                {{
                  a.left
                    ? 'Puede llevar ' + a.left + (a.left === 1 ? ' libro' : ' libros')
                    : 'Sin préstamos por ahora'
                }}
              </span>
            } @else if (visitorDetail.isLoading()) {
              <div hlmSkeleton class="ms-3 h-5 w-28 rounded-full"></div>
            }
            <!-- La lupa abre un diálogo pequeño para buscarlo. -->
            <button
              hlmBtn
              type="button"
              variant="outline"
              size="icon-sm"
              class="ms-auto"
              aria-label="Buscar visitante"
              hlmTooltip="Buscar visitante"
              (click)="searchVisitor()"
            >
              <ng-icon [svg]="icons.search" />
            </button>
          </header>
          <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
          <dl [class]="fields">
            @for (f of visitorFields(); track f.label; let i = $index) {
              <div [class]="field">
                <span [class]="fieldIcon(i, f.value)" aria-hidden="true"
                  ><ng-icon [svg]="f.icon"
                /></span>
                <div class="min-w-0 text-sm">
                  <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
                  <dd class="truncate" [class.text-muted-foreground]="!f.value">
                    {{ f.value || '---' }}
                  </dd>
                </div>
              </div>
            }
          </dl>
        </section>

        <section aria-labelledby="loan-heading" [class]="card">
          <h2 id="loan-heading" [class]="heading">Préstamo</h2>
          <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
          <dl [class]="fields">
            <div [class]="field">
              <span [class]="fieldIcon(0, manager())" aria-hidden="true"
                ><ng-icon [svg]="icons.manager"
              /></span>
              <div class="min-w-0 text-sm">
                <dt class="text-xs text-muted-foreground">Encargado</dt>
                <dd class="truncate">{{ manager() }}</dd>
              </div>
            </div>
            <div [class]="field">
              <span [class]="fieldIcon(1, true)" aria-hidden="true"
                ><ng-icon [svg]="icons.created"
              /></span>
              <div class="min-w-0 text-sm">
                <dt class="text-xs text-muted-foreground">Creación</dt>
                <dd>{{ createdLabel }}</dd>
              </div>
            </div>
            <div [class]="field">
              <span [class]="fieldIcon(2, true)" aria-hidden="true"
                ><ng-icon [svg]="icons.due"
              /></span>
              <div class="min-w-0 text-sm">
                <dt class="text-xs text-muted-foreground">Vencimiento</dt>
                <dd>{{ dueLabel }}</dd>
              </div>
            </div>
            <!-- Un dato más; al darle click se abre un diálogo pequeño para escribirla. -->
            <div class="mb-3 min-w-0">
              <dt class="sr-only">Notas</dt>
              <dd>
                <button
                  type="button"
                  class="-m-1 flex w-[calc(100%+0.5rem)] min-w-0 items-center gap-2.5 rounded-md p-1 text-start focus-ring hover:bg-accent"
                  (click)="editNotes()"
                >
                  <span [class]="fieldIcon(3, notes())" aria-hidden="true"
                    ><ng-icon [svg]="icons.notes"
                  /></span>
                  <span class="min-w-0 text-sm">
                    <span class="block text-xs text-muted-foreground" aria-hidden="true"
                      >Notas</span
                    >
                    <span class="block truncate" [class.text-muted-foreground]="!notes()">
                      {{ notes() || 'Agregar nota' }}
                    </span>
                  </span>
                </button>
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <div class="flex min-h-0 flex-1 flex-col gap-5 @4xl/main:min-h-80 @4xl/main:flex-row">
        <section
          aria-label="Ejemplares"
          class="@container flex min-h-80 min-w-0 flex-1 flex-col rounded-md border bg-card @4xl/main:min-h-0"
        >
          <header class="flex shrink-0 flex-wrap items-center gap-3 px-4 py-3">
            <div hlmInputGroup class="h-8 w-full shrink-0 @2xl:w-96">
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
            <!-- Como la categoría en libros: se elige ahí mismo, buscando; con valor, se quita. -->
            <app-quick-filter
              class="max-w-full"
              name="Estantería"
              [value]="shelf()"
              [fetchOptions]="shelfOptions"
              (picked)="shelf.set($event)"
              (cleared)="shelf.set(undefined)"
            />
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
            } @else if (items().length) {
              <!-- Con otra búsqueda en camino se ven los resultados anteriores, atenuados. -->
              <ul
                aria-label="Ejemplares de la biblioteca"
                class="transition-opacity"
                [class]="list + (copies.isLoading() ? ' opacity-50 delay-200' : ' delay-0')"
                [attr.aria-busy]="copies.isLoading()"
              >
                @for (c of items(); track c.id) {
                  @let checked = selected().has(c.id);
                  <li [class]="checked ? selectedRow : row">
                    <input
                      type="checkbox"
                      class="size-4 cursor-pointer rounded-sm accent-primary focus-ring"
                      [attr.aria-label]="'Seleccionar #' + c.id"
                      [checked]="checked"
                      [disabled]="!checked && full()"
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
                    <div class="flex flex-wrap justify-end gap-1.5">
                      @for (w of warnings(c); track w.label) {
                        <app-status-badge name="Estado" [status]="w" />
                      }
                    </div>
                  </li>
                }
                @if (copies.hasMore()) {
                  <li class="col-span-full">
                    <app-load-more #end [list]="copies" />
                  </li>
                }
              </ul>
            } @else {
              @if (query() || shelf()) {
                <!-- Grid para que ocupe todo el alto de la lista. -->
                <div class="grid h-full p-3">
                  <app-empty-state
                    title="Sin resultados"
                    description="Prueba con otra búsqueda o quita algún filtro."
                    [icon]="emptyIcon"
                  />
                </div>
              } @else {
                <p class="p-3 text-sm text-muted-foreground">
                  No hay ejemplares disponibles en la biblioteca.
                </p>
              }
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
                  <!-- Los avisos de la lista, en un icono de su color; el nombre, en el tooltip. -->
                  @for (w of warnings(c); track w.label) {
                    <span class="flex shrink-0 p-0.5" [class]="w.color" [hlmTooltip]="w.label">
                      <ng-icon [svg]="w.icon" aria-hidden="true" />
                      <span class="sr-only">{{ w.label }}</span>
                    </span>
                  }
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
          @if (registering.error(); as message) {
            <p role="alert" class="border-t px-4 py-2 text-sm text-destructive">{{ message }}</p>
          }
          <!-- El tooltip va fuera para que salga también desactivado. -->
          <footer class="flex shrink-0 gap-2 border-t px-4 py-3">
            <button
              hlmBtn
              type="button"
              variant="outline"
              size="sm"
              [disabled]="!selected().size || registering.saving()"
              (click)="clearSelection()"
            >
              Limpiar
            </button>
            <span class="flex flex-1" [hlmTooltip]="missing()">
              <button
                hlmBtn
                type="button"
                size="sm"
                class="flex-1"
                [disabled]="!!missing() || registering.saving()"
                [attr.aria-busy]="registering.saving()"
                (click)="register()"
              >
                <ng-icon [svg]="icons.register" strokeWidth="2.75" />
                Crear préstamo
              </button>
            </span>
          </footer>
        </section>
      </div>
    </div>
  `,
})
export class NewLoanPage {
  /** Sin resultados de la búsqueda, como en las listas (ver `ListPage`). */
  protected readonly emptyIcon = lucideSearchX;
  private readonly labels = inject(LabelService);
  private readonly shelves = inject(ShelfService);
  private readonly dialog = inject(HlmDialogService);
  private readonly library = inject(WorkingLibrary);
  private readonly session = inject(Session);
  private readonly loans = inject(LoanService);
  private readonly visitors = inject(VisitorService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Quien lo registra: la cuenta con sesión. */
  protected readonly manager = computed(() => this.session.account()?.fullName ?? '');
  private readonly now = new Date();
  protected readonly createdLabel = formatLongDate(this.now.toISOString());
  protected readonly dueLabel = formatLongDate(
    new Date(
      this.now.getFullYear(),
      this.now.getMonth(),
      this.now.getDate() + LOAN_DAYS,
    ).toISOString(),
  );
  protected readonly notes = signal('');

  protected readonly visitor = signal<Visitor | null>(null);
  /** Siempre los cuatro; sin visitante (o sin grado), vacíos. */
  protected readonly visitorFields = computed(() => {
    const v = this.visitor();
    return [
      { label: 'Nombre', value: v?.name, icon: lucideUser },
      { label: 'Rol', value: v?.role.label, icon: lucideIdCard },
      { label: 'Grado', value: v?.grade?.label, icon: lucideGraduationCap },
      { label: 'Reputación', value: v && REPUTATIONS[v.reputation].label, icon: lucideStar },
    ];
  });

  protected readonly search = signal('');
  private readonly typed = debounced(computed(() => this.search().trim()));
  /** Al vaciarla no espera a la pausa. */
  protected readonly query = computed(() => (this.search().trim() ? this.typed() : ''));
  private readonly end = viewChild('end', { read: ElementRef<HTMLElement> });
  /** La que filtra los ejemplares; al cambiar de biblioteca, ninguna. */
  protected readonly shelf = linkedSignal<unknown, Option | undefined>({
    source: this.library.current,
    computation: () => undefined,
  });
  /** Las de la biblioteca de trabajo, la general primero, buscadas aquí. */
  protected readonly shelfOptions = async (search: string): Promise<Option[]> => {
    const library = this.library.current();
    if (!library) return [];
    const shelves = await this.shelves.all(library);
    return matching(
      shelves.map((s) => ({ id: s.id, label: s.name })),
      search,
    );
  };
  /** Los que se pueden prestar (sin los que están en otro préstamo), sin importar el tejuelo. */
  protected readonly copies = pagedList({
    criteria: () => {
      const library = this.library.current();
      return (
        library && { library, search: this.query(), shelf: this.shelfFilter(), available: true }
      );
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

  /** El ejemplar con el que se llegó (`?ejemplar=`), p. ej. desde un libro o un estante. */
  private readonly arrival = resource({
    params: () => {
      const library = this.library.current();
      const copyId = Number(this.route.snapshot.queryParamMap.get('ejemplar')) || undefined;
      return library && copyId ? { library, copyId } : undefined;
    },
    loader: ({ params }) => this.labels.copy(params.library, params.copyId),
  });
  /** Solo si se puede prestar, como los de la lista. */
  private readonly arrived = computed(() => {
    const copy = this.arrival.hasValue() ? this.arrival.value() : undefined;
    return copy && !copy.onLoan ? copy : undefined;
  });
  /**
   * La lista, con el de `?ejemplar=` primero para encontrarlo fácil, mientras entre en la
   * búsqueda y el estante.
   */
  protected readonly items = computed(() => {
    const items = this.copies.items();
    const arrived = this.arrived();
    const shelf = this.shelf();
    if (!arrived || this.query() || (shelf && shelf.id !== arrived.shelf.id)) return items;
    return [arrived, ...items.filter((c) => c.id !== arrived.id)];
  });

  /** Su detalle, para saber cuántos más puede llevarse. */
  protected readonly visitorDetail = resource({
    params: () => this.visitor()?.id,
    loader: ({ params }) => this.visitors.detail(params),
  });
  /** Si no se pudo saber, no limita: el backend lo vuelve a comprobar al registrarlo. */
  protected readonly allowance = computed(() =>
    this.visitorDetail.hasValue() ? this.visitorDetail.value().allowance : undefined,
  );
  /** Ya marcó todos los que puede llevarse: no deja marcar más. */
  protected readonly full = computed(() => {
    const a = this.allowance();
    return !!a && this.selected().size >= a.left;
  });
  protected readonly allowanceHint = (a: LoanAllowance) =>
    a.blocking >= a.blockAt
      ? `Primero tiene que devolver los ${a.blocking} que tiene atrasados`
      : `Tiene ${a.open} de ${a.max} libros sin devolver`;

  /** Lo que falta para registrarlo, en el tooltip del botón; vacío si está todo. */
  protected readonly missing = computed(() => {
    if (!this.visitor()) return 'Elige al visitante';
    const a = this.allowance();
    if (a && !a.left) return this.allowanceHint(a);
    if (!this.selected().size) return 'Marca al menos un ejemplar';
    if (a && this.selected().size > a.left) return `Solo puede llevar ${a.left}`;
    return '';
  });

  /** Las migas que la página del libro pone delante: vuelven aquí. */
  protected readonly from: Crumb[] = [
    { label: 'Préstamos', link: '/prestamos', icon: lucideNotebookPen },
    { label: 'Nuevo préstamo', link: '/prestamos/nuevo' },
  ];
  protected readonly shownLabel = shownLabel;
  protected readonly warnings = warnings;
  protected readonly placeholders = [1, 2, 3];
  /** Como en tejuelos: casilla, título (con el número; tejuelo debajo) y si se puede prestar. */
  protected readonly list = `${COPY_LIST} grid-cols-[auto_minmax(0,1fr)_auto] content-start gap-x-4`;
  protected readonly row = COPY_ROW;
  protected readonly selectedRow = SELECTED_COPY_ROW;
  /** Como la ficha de un libro: recuadro discontinuo y datos en dos columnas. */
  protected readonly card =
    '@container flex flex-col rounded-sm border border-dashed border-foreground/25';
  protected readonly fields = 'grid gap-x-6 px-4 pt-3 @lg:grid-cols-2';
  protected readonly heading =
    'flex h-11 shrink-0 items-center px-4 text-sm font-medium text-muted-foreground';
  protected readonly field = 'mb-3 flex min-w-0 items-center gap-2.5';
  /** El icono de cada dato, de un tono de la paleta si tiene valor (como en la ficha). */
  protected readonly fieldIcon = (i: number, value: unknown) =>
    `flex size-8 shrink-0 items-center justify-center rounded-full border ${value ? hue(i) : 'text-muted-foreground'}`;
  protected readonly icons = {
    manager: lucideUserCheck,
    created: lucideCalendarPlus,
    due: lucideCalendarCheck,
    notes: lucideStickyNote,
    register: lucidePlus,
    search: lucideSearch,
    remove: lucideX,
  };

  constructor() {
    setBreadcrumbs(() => [this.from[0], { label: 'Nuevo préstamo' }]);
    // El de `?ejemplar=`, ya marcado al llegar; una sola vez.
    const marked = effect(() => {
      const copy = this.arrived();
      if (!copy) return;
      untracked(() => this.selected.update((map) => new Map(map).set(copy.id, copy)));
      marked.destroy();
    });
  }

  /** Abre el buscador; si se elige alguno, pasa a ser el visitante. */
  protected searchVisitor() {
    this.dialog
      .open<Visitor>(VisitorSearchDialog, {
        closeLabel: 'Cerrar',
        contentClass:
          'sm:max-w-xl pt-4 [&>[hlmdialogclose]]:top-2 bg-[color-mix(in_oklab,var(--card),var(--popover)_65%)]',
      })
      .closed$.subscribe((visitor) => {
        if (visitor) this.visitor.set(visitor);
      });
  }

  /** Abre la nota en un diálogo; al guardar, la reemplaza. */
  protected editNotes() {
    this.dialog
      .open<string>(NoteDialog, {
        closeLabel: 'Cerrar',
        contentClass: 'sm:max-w-md',
        context: { note: this.notes() } satisfies NoteDialogData,
      })
      .closed$.subscribe((note) => {
        if (note !== undefined) this.notes.set(note);
      });
  }

  /** Como lo pide la lista de tejuelos. */
  private shelfFilter() {
    const shelf = this.shelf();
    return shelf && { id: shelf.id, name: shelf.label };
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

  protected readonly registering = saver();

  /** Lo registra y lleva a su detalle en la página de préstamos: es el más reciente, sin buscar. */
  protected async register() {
    const library = this.library.current();
    const visitor = this.visitor();
    if (!library || !visitor || !this.selected().size) return;
    let id: number | undefined;
    const notes = this.notes().trim();
    const registered = await this.registering.run(
      async () =>
        (id = await this.loans.create(
          {
            visitorId: visitor.id,
            copyIds: [...this.selected().keys()],
            notes: notes || undefined,
          },
          library,
        )),
      newLoanError,
    );
    if (!registered || id === undefined) return;
    void this.router.navigate(['/prestamos'], { queryParams: { prestamo: id } });
  }
}
