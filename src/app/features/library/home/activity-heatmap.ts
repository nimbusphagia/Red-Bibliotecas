import {
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { VisHeatmapModule, VisSingleContainerModule, VisTooltipModule } from '@unovis/angular';
import { Heatmap } from '@unovis/ts/components/heatmap';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { WorkingLibrary } from '../working-library';
import { type ActivityDay, ActivityService } from './activity.service';
import { HomeCard } from './home-card';

/** Cuántos años se pueden elegir, del actual hacia atrás. */
const YEARS = 3;

/**
 * Medidas del calendario: lo que ocupan las etiquetas de los días (a la izquierda) y de los meses
 * (arriba), el hueco entre celdas y el lado de una celda. Por debajo del mínimo, scroll
 * horizontal; por encima del máximo, el calendario no llena el ancho.
 */
const LABELS_LEFT = 26;
const LABELS_TOP = 17;
const GAP = 3;
const MIN_CELL = 8;
const MAX_CELL = 28;

/** Lo que espera el detalle de un día antes de salir, para que no aparezca al solo pasar. */
const TOOLTIP_DELAY = 500;

/** Del vacío al más activo; los tonos, del acento sobre el gris de las celdas vacías. */
const STEPS = [35, 55, 78, 100].map(
  (p) => `color-mix(in oklab, var(--primary) ${p}%, var(--muted))`,
);

/** Solo lunes, miércoles y viernes, para que no se amontonen. */
const WEEKDAYS = ['lun', '', 'mié', '', 'vie', '', ''];

const MONTH = new Intl.DateTimeFormat('es', { month: 'short' });
const DATE = new Intl.DateTimeFormat('es', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const DAY = 24 * 60 * 60 * 1000;

/** Un día del calendario, con o sin actividad. */
interface Cell extends Omit<ActivityDay, 'date'> {
  date: Date;
  total: number;
}

/** La celda que Unovis pasa al tooltip, con el día dentro. */
interface HeatmapCell {
  datum?: Cell;
}

/** `YYYY-MM-DD` del día local, como los manda el backend. */
const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** El mes abreviado, sin el punto: «ene», «feb». */
const month = (d: Date) => MONTH.format(d).replace('.', '');

const count = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : '');

/**
 * Lo que se hizo cada día de un año en la biblioteca de trabajo (préstamos, devoluciones,
 * entradas y salidas), en un calendario por semanas: más oscuro, más actividad. El año, en la
 * lista de al lado, como en GitHub; el detalle del día, al detenerse sobre él.
 */
@Component({
  selector: 'app-activity-heatmap',
  imports: [
    HlmButtonImports,
    HlmSkeletonImports,
    HomeCard,
    RetryAlert,
    VisHeatmapModule,
    VisSingleContainerModule,
    VisTooltipModule,
  ],
  host: { class: 'contents' },
  // Los colores de Unovis, con los tokens del tema.
  styles: `
    .heatmap {
      --vis-font-family: var(--font-sans);
      --vis-heatmap-cell-fill-color: var(--muted);
      --vis-heatmap-label-color: var(--muted-foreground);
      --vis-heatmap-label-font-size: 11px;
      --vis-tooltip-background-color: var(--popover);
      --vis-tooltip-text-color: var(--popover-foreground);
      --vis-tooltip-border-color: var(--border);
      --vis-tooltip-border-radius: 4px;
      --vis-tooltip-padding: 3px 7px;
      /* El tooltip no fija letra: hereda esta. */
      font-size: 11px;
      line-height: 1.4;
    }
  `,
  template: `
    <app-home-card title="Actividad" [count]="total()">
      <div class="flex gap-2 px-4 pt-3 pb-4">
        <div class="min-w-0 flex-1">
          @if (days.error()) {
            <app-retry-alert message="No se pudo cargar la actividad" (retry)="days.reload()" />
          } @else if (cells(); as cells) {
            <div #frame class="heatmap overflow-x-auto">
              <vis-single-container
                [width]="size().width"
                [height]="size().height"
                [duration]="0"
                [ariaLabel]="'Actividad de ' + year() + ': ' + total() + ' acciones'"
              >
                <vis-heatmap
                  [data]="cells"
                  [value]="value"
                  [offset]="offset()"
                  [numRows]="7"
                  [numColumns]="columns()"
                  [cellPadding]="gap"
                  [cellCornerRadius]="2"
                  [colorRange]="steps"
                  [colorDomain]="[1, max()]"
                  [columnLabel]="columnLabel()"
                  [rowLabel]="rowLabel"
                />
                <vis-tooltip [triggers]="triggers" [showDelay]="tooltipDelay" />
              </vis-single-container>
              <div
                class="mt-2 flex items-center gap-1 text-xs text-muted-foreground"
                [style.padding-left.px]="labelsLeft"
                [style.width.px]="size().width"
              >
                Menos
                <span class="size-3 rounded-xs bg-muted" aria-hidden="true"></span>
                @for (step of steps; track step) {
                  <span
                    class="size-3 rounded-xs"
                    [style.background]="step"
                    aria-hidden="true"
                  ></span>
                }
                Más
              </div>
            </div>
          } @else {
            <div
              hlmSkeleton
              role="status"
              aria-label="Cargando actividad"
              class="h-36 w-full"
            ></div>
          }
        </div>

        <!-- Los años, como la lista de al lado del calendario de GitHub. -->
        <ul
          role="radiogroup"
          aria-label="Año"
          class="flex shrink-0 flex-col gap-1"
          [style.margin-top.px]="labelsTop"
        >
          @for (y of years; track y) {
            <li>
              <button
                hlmBtn
                type="button"
                size="sm"
                role="radio"
                class="h-7 w-14 justify-center px-2 text-xs tabular-nums"
                [variant]="year() === y ? 'default' : 'ghost'"
                [attr.aria-checked]="year() === y"
                (click)="year.set(y)"
              >
                {{ y }}
              </button>
            </li>
          }
        </ul>
      </div>
    </app-home-card>
  `,
})
export class ActivityHeatmap {
  private readonly service = inject(ActivityService);
  private readonly library = inject(WorkingLibrary);

  /** Hoy, al cargar. */
  private readonly today = (() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  })();

  /** Los que se pueden elegir, del actual hacia atrás. */
  protected readonly years = Array.from({ length: YEARS }, (_, i) => this.today.getFullYear() - i);
  protected readonly year = signal(this.today.getFullYear());

  /** Primer y último día del año; el actual, hasta hoy. */
  private readonly range = computed(() => {
    const from = new Date(this.year(), 0, 1);
    const end = new Date(this.year(), 11, 31);
    return { from, end, to: end > this.today ? this.today : end };
  });

  protected readonly days = resource({
    params: () => {
      const library = this.library.current();
      const { from, to } = this.range();
      return library && { library, from: isoDate(from), to: isoDate(to) };
    },
    loader: ({ params }) => this.service.byDay(params.library, params.from, params.to),
  });

  /** Cuántos días se muestran; con `round`, por los cambios de horario. */
  private readonly dayCount = computed(() => {
    const { from, to } = this.range();
    return Math.round((to.getTime() - from.getTime()) / DAY) + 1;
  });

  /** Todos los días del periodo, también los vacíos, que el backend no manda. */
  protected readonly cells = computed((): Cell[] | undefined => {
    if (!this.days.hasValue()) return undefined;
    const byDate = new Map(this.days.value().map((d) => [d.date, d]));
    const { from } = this.range();
    return Array.from({ length: this.dayCount() }, (_, i) => {
      const date = new Date(from);
      date.setDate(from.getDate() + i);
      const d = byDate.get(isoDate(date));
      const loans = d?.loans ?? 0;
      const returns = d?.returns ?? 0;
      const entries = d?.entries ?? 0;
      const exits = d?.exits ?? 0;
      return { date, loans, returns, entries, exits, total: loans + returns + entries + exits };
    });
  });

  protected readonly total = computed(() => this.cells()?.reduce((sum, c) => sum + c.total, 0));
  protected readonly max = computed(() => Math.max(1, ...(this.cells() ?? []).map((c) => c.total)));

  /** Celdas vacías antes del primer día, para que cada fila sea un día de la semana. */
  protected readonly offset = computed(() => (this.range().from.getDay() + 6) % 7);

  private readonly frame = viewChild<ElementRef<HTMLElement>>('frame');
  /** El ancho sin el relleno del marco, que cambia con la ventana y el menú lateral. */
  private readonly width = signal(0);

  /** Las semanas del periodo entero, aunque aún no termine, para que las celdas no cambien. */
  protected readonly columns = computed(() => {
    const { from, end } = this.range();
    const days = Math.round((end.getTime() - from.getTime()) / DAY) + 1;
    return Math.ceil((days + this.offset()) / 7);
  });

  /**
   * Celdas cuadradas que llenan el ancho, entre el mínimo y el máximo; el alto, el de siete de
   * ellas más los meses.
   */
  protected readonly size = computed(() => {
    const columns = this.columns();
    const fit = (this.width() - LABELS_LEFT - GAP * (columns - 1)) / columns;
    const cell = Math.min(MAX_CELL, Math.max(MIN_CELL, fit));
    return {
      width: LABELS_LEFT + columns * cell + GAP * (columns - 1),
      height: LABELS_TOP + 7 * cell + 6 * GAP,
    };
  });

  constructor() {
    effect((onCleanup) => {
      const frame = this.frame()?.nativeElement;
      if (!frame) return;
      const observer = new ResizeObserver(([entry]) => this.width.set(entry.contentRect.width));
      observer.observe(frame);
      onCleanup(() => observer.disconnect());
    });
  }

  /** El mes, en la primera semana en que aparece. */
  protected readonly columnLabel = computed(() => {
    const { from } = this.range();
    const offset = this.offset();
    return (column: number) => {
      const first = column * 7 - offset;
      const date = new Date(from);
      date.setDate(from.getDate() + Math.max(0, first));
      const before = new Date(date);
      before.setDate(date.getDate() - 7);
      if (first > 0 && before.getMonth() === date.getMonth()) return undefined;
      return month(date);
    };
  });

  protected readonly value = (c: Cell) => c.total || undefined;
  protected readonly rowLabel = (row: number) => WEEKDAYS[row];
  protected readonly triggers = {
    [Heatmap.selectors.cell]: ({ datum: c }: HeatmapCell) => {
      if (!c) return '';
      const parts = [
        count(c.loans, 'préstamo', 'préstamos'),
        count(c.returns, 'devolución', 'devoluciones'),
        count(c.entries, 'entrada', 'entradas'),
        count(c.exits, 'salida', 'salidas'),
      ].filter(Boolean);
      return `<strong>${DATE.format(c.date)}</strong><br>${parts.join(' · ') || 'Sin actividad'}`;
    },
  };

  protected readonly steps = STEPS;
  protected readonly gap = GAP;
  /** Para alinear la leyenda con la primera semana y los años con la primera fila. */
  protected readonly labelsLeft = LABELS_LEFT;
  protected readonly labelsTop = LABELS_TOP;
  protected readonly tooltipDelay = TOOLTIP_DELAY;
}
