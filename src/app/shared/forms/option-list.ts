import {
  afterNextRender,
  booleanAttribute,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  model,
  type OnInit,
  output,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { BrnComboboxChipRemove, BrnComboboxMultiple } from '@spartan-ng/brain/combobox';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { FieldIcon } from '../ui/field-icon';
import type { Option } from '../models';
import { debounced } from '../utils/debounced';

let nextId = 0;
/** Id de la opción «Crear …», que no es del backend. */
const CREATE = -1;

/**
 * Varias opciones del backend, en orden:
 * `<app-option-list label="Escritor" plural="Escritores" [(value)]="writers" [fetchOptions]="search" />`.
 * Combobox de spartan con chips: las elegidas van como chips dentro del campo,
 * seguidas del buscador, y con más de una, su número en un badge junto al label. Al abrirlo muestra las primeras opciones (búsqueda
 * vacía); al escribir pide al backend con el texto, que es quien filtra. Una
 * opción se quita con un click en su chip, volviéndola a elegir o con retroceso.
 * Sin el foco, las elegidas se resumen en una línea («Borges, Arguedas»,
 * truncada); al entrar vuelven los chips y el buscador. Con
 * `createLabel`, la lista termina en «Crear …», que avisa con `create` y el texto
 * buscado: quien lo usa crea la opción y la agrega.
 */
@Component({
  selector: 'app-option-list',
  imports: [
    BrnComboboxChipRemove,
    FieldIcon,
    HlmBadgeImports,
    HlmComboboxImports,
    HlmFieldImports,
    NgIcon,
  ],
  host: { class: 'block', '(document:pointerdown)': 'pointerDown($event)' },
  template: `
    <div hlmField class="gap-2" (focusin)="edit()" (focusout)="onFocusOut($event)">
      <label hlmFieldLabel [for]="summarized() ? summaryId : inputId" [class.sr-only]="hideLabel()">
        @if (icon(); as icon) {
          <app-field-icon [svg]="icon" [filled]="value().length > 0" [hue]="iconHue()" />
        }
        {{ value().length > 1 ? (plural() ?? label()) : label() }}
        @if (value().length > 1) {
          <span
            hlmBadge
            variant="outline"
            class="px-1.5 font-normal text-muted-foreground tabular-nums"
            >{{ value().length }}</span
          >
        }
        @if (required()) {
          <span class="text-destructive" aria-hidden="true">*</span>
          <span class="sr-only">(obligatorio)</span>
        }
      </label>
      @if (summarized()) {
        <button
          type="button"
          [id]="summaryId"
          class="flex h-9 w-full min-w-0 cursor-text items-center rounded-md border border-input bg-transparent px-2.5 text-start text-sm shadow-xs disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30"
        >
          <span class="truncate">{{ summary() }}</span>
        </button>
      }
      <div [class.hidden]="summarized()">
        <hlm-combobox-multiple
          [value]="value()"
          (valueChange)="change($event)"
          [(search)]="search"
          [filter]="all"
          [itemToString]="toLabel"
          [isItemEqualToValue]="sameId"
          (stateChanged)="$event === 'open' && expand()"
          (closed)="closed()"
        >
          <hlm-combobox-chips>
            <ng-template hlmComboboxValues let-values>
              @for (option of values; track option.id) {
                <hlm-combobox-chip class="dark:bg-input" [value]="option" [showRemove]="false">
                  <button
                    brnComboboxChipRemove
                    [attr.aria-label]="'Quitar ' + option.label"
                    (mousedown)="$event.preventDefault()"
                    class="-mx-1.5 h-full cursor-pointer rounded-sm px-1.5 hover:bg-destructive/10 hover:text-destructive"
                  >
                    {{ option.label }}
                  </button>
                </hlm-combobox-chip>
              }
            </ng-template>
            <input
              #chipInput
              hlmComboboxChipInput
              [id]="inputId"
              [placeholder]="value().length ? '' : placeholder()"
            />
          </hlm-combobox-chips>

          <div *hlmComboboxPortal hlmComboboxContent class="dark:ring-white/15">
            @if (pending()) {
              <p hlmComboboxStatus>Buscando...</p>
            } @else if (results.error()) {
              <p hlmComboboxStatus class="text-destructive">No se pudo buscar</p>
            } @else if (!results.value().length && !createOption()) {
              <p hlmComboboxStatus>Sin resultados</p>
            } @else {
              <div hlmComboboxList [attr.aria-label]="label()">
                @for (option of results.value(); track option.id) {
                  <hlm-combobox-item class="dark:data-highlighted:bg-input" [value]="option">
                    <span class="truncate">{{ option.label }}</span>
                    @if (option.detail) {
                      <span class="truncate text-xs text-muted-foreground">{{
                        option.detail
                      }}</span>
                    }
                  </hlm-combobox-item>
                }
                @if (createOption(); as option) {
                  <hlm-combobox-item class="dark:data-highlighted:bg-input" [value]="option">
                    <ng-icon [svg]="icons.create" class="text-muted-foreground" />
                    <span class="truncate">{{ option.label }}</span>
                  </hlm-combobox-item>
                }
              </div>
            }
          </div>
        </hlm-combobox-multiple>
      </div>
      <hlm-field-error [forceShow]="!!error()">{{ error() }}</hlm-field-error>
    </div>
  `,
})
export class OptionList implements OnInit {
  readonly label = input.required<string>();
  readonly value = model<Option[]>([]);
  readonly fetchOptions = input.required<(search: string) => Promise<Option[]>>();
  /** Lo que se crea, como «escritor»: sin él no se ofrece crear. */
  readonly createLabel = input<string>();
  /** SVG de @ng-icons/lucide, delante del label. */
  readonly icon = input<string>();
  /** El tono del icono cuando hay algo elegido (ver `FieldIcon`). */
  readonly iconHue = input(0);
  /** Lo marca como obligatorio en el label. */
  readonly required = input(false, { transform: booleanAttribute });
  /** El error a mostrar debajo, si lo hay (quien lo usa decide cuándo). */
  readonly error = input<string | null>(null);
  /** Lo que muestra el buscador vacío. */
  readonly placeholder = input('Buscar...');
  /** El label con más de una elegida; sin él, el label no cambia. */
  readonly plural = input<string>();
  /** El label solo para lectores de pantalla, cuando quien lo usa ya lo muestra. */
  readonly hideLabel = input(false, { transform: booleanAttribute });
  /** Al aparecer, entra con el foco en el buscador y la lista abierta. */
  readonly autoOpen = input(false, { transform: booleanAttribute });
  /** Se salió del campo y la lista ya terminó de cerrarse. */
  readonly done = output();
  /** Se eligió «Crear …», con el texto buscado. */
  readonly create = output<string>();

  protected readonly inputId = `option-list-${nextId++}`;
  protected readonly summaryId = `${this.inputId}-summary`;
  protected readonly icons = { create: lucidePlus };

  /** Filtra el backend: aquí se muestran todas las que llegan. */
  protected readonly all = () => true;
  protected readonly toLabel = (option: Option) => option.label;
  protected readonly sameId = (a: Option, b?: Option | null) => a.id === b?.id;

  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** El último click fue fuera del campo y de su lista. */
  private pointerOutside = false;
  private readonly chipInput = viewChild.required<ElementRef<HTMLInputElement>>('chipInput');
  private readonly combobox = viewChild.required(BrnComboboxMultiple);

  /** Con el foco dentro: chips y buscador en lugar del resumen. */
  protected readonly editing = signal(false);
  /**
   * La lista abierta, hasta que termina de cerrarse: ocultar el campo antes la
   * deja sin ancla y salta a la esquina.
   */
  protected readonly expanded = signal(false);
  protected readonly summarized = computed(
    () => !this.editing() && !this.expanded() && this.value().length > 0,
  );
  protected readonly summary = computed(() =>
    this.value()
      .map((o) => o.label)
      .join(', '),
  );

  /** No se pide nada hasta abrirlo la primera vez. */
  protected readonly opened = signal(false);
  protected readonly search = signal('');
  private readonly query = debounced(this.search);

  protected readonly results = resource({
    params: () =>
      this.opened() ? { search: this.query().trim(), fetch: this.fetchOptions() } : undefined,
    loader: ({ params }) => params.fetch(params.search),
    defaultValue: [],
  });

  /** Mientras corre el debounce ya no valen los resultados anteriores. */
  protected readonly pending = computed(
    () => this.search() !== this.query() || this.results.isLoading(),
  );

  /**
   * «Crear …» como una opción más, para elegirla también con el teclado; su
   * `detail` lleva el texto buscado.
   */
  protected readonly createOption = computed((): Option | null => {
    const what = this.createLabel();
    if (!what) return null;
    const text = this.search().trim();
    return { id: CREATE, label: text ? `Crear ${what} «${text}»` : `Crear ${what}…`, detail: text };
  });

  protected expand() {
    this.opened.set(true);
    this.expanded.set(true);
  }

  /**
   * Al entrar al resumen, el foco pasa al buscador una vez que se ve, con la
   * lista ya abierta: un solo click, como en el campo vacío.
   */
  ngOnInit() {
    if (!this.autoOpen()) return;
    this.editing.set(true);
    afterNextRender(
      () => {
        this.chipInput().nativeElement.focus();
        this.combobox().open();
      },
      { injector: this.injector },
    );
  }

  protected pointerDown(event: PointerEvent) {
    const target = event.target as Element | null;
    this.pointerOutside =
      !!target && !this.host.nativeElement.contains(target) && !target.closest('.cdk-overlay-pane');
  }

  /**
   * Al cerrarse la lista con un click fuera, el popover le devuelve el foco al
   * buscador y el campo seguiría abierto: se le quita, y al salir el foco vuelve
   * el resumen (ver `onFocusOut`).
   */
  protected closed() {
    this.expanded.set(false);
    if (this.pointerOutside) {
      this.pointerOutside = false;
      setTimeout(() => {
        const active = document.activeElement;
        if (active instanceof HTMLElement && this.host.nativeElement.contains(active))
          active.blur();
      });
      return;
    }
    if (!this.editing()) this.done.emit();
  }

  protected edit() {
    if (this.editing()) return;
    const fromSummary = this.summarized();
    this.editing.set(true);
    if (!fromSummary) return;
    afterNextRender(
      () => {
        this.chipInput().nativeElement.focus();
        this.combobox().open();
      },
      { injector: this.injector },
    );
  }

  /**
   * Las opciones de la lista no se llevan el foco, así que solo se vuelve al
   * resumen al salir del campo. El resumen pierde el foco al ocultarse: eso no cuenta.
   */
  protected onFocusOut(event: FocusEvent) {
    const container = event.currentTarget as HTMLElement;
    if ((event.target as HTMLElement).id === this.summaryId) return;
    if (container.contains(event.relatedTarget as Node | null)) return;
    this.editing.set(false);
    if (!this.expanded()) this.done.emit();
  }

  /**
   * Con la lista cerrada, Escape vacía el combobox (llega `null`): se deshace
   * con una copia nueva de las de antes, para que el combobox las reciba. Si
   * entre las elegidas viene «Crear …», no se agrega: se avisa con `create`.
   */
  protected change(options: Option[] | null | undefined) {
    const create = options?.find((o) => o.id === CREATE);
    if (create) {
      this.value.set([...this.value()]);
      this.search.set('');
      this.create.emit(create.detail ?? '');
      return;
    }
    this.value.set(options ?? [...this.value()]);
  }
}
