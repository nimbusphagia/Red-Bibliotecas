import { Component, computed, input, model, output, resource, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import type { Option } from '../models';
import { debounced } from '../utils/debounced';

let nextId = 0;
/** Id de la opción «Crear …», que no es del backend. */
const CREATE = -1;

/**
 * Varias opciones del backend, en orden:
 * `<app-option-list label="Escritores" [(value)]="writers" [fetchOptions]="search" />`.
 * Combobox de spartan con chips: las elegidas van como chips dentro del campo,
 * seguidas del buscador. Al abrirlo muestra las primeras opciones (búsqueda
 * vacía); al escribir pide al backend con el texto, que es quien filtra. Una
 * opción se quita desde su chip, volviéndola a elegir o con retroceso. Con
 * `createLabel`, la lista termina en «Crear …», que avisa con `create` y el texto
 * buscado: quien lo usa crea la opción y la agrega.
 */
@Component({
  selector: 'app-option-list',
  imports: [HlmComboboxImports, HlmFieldImports, NgIcon],
  host: { class: 'block' },
  template: `
    <div hlmField class="gap-2">
      <label hlmFieldLabel [for]="inputId">{{ label() }}</label>
      <hlm-combobox-multiple
        [value]="value()"
        (valueChange)="change($event)"
        [(search)]="search"
        [filter]="all"
        [itemToString]="toLabel"
        [isItemEqualToValue]="sameId"
        (stateChanged)="$event === 'open' && opened.set(true)"
      >
        <hlm-combobox-chips>
          <ng-template hlmComboboxValues let-values>
            @for (option of values; track option.id) {
              <hlm-combobox-chip class="dark:bg-input" [value]="option">{{
                option.label
              }}</hlm-combobox-chip>
            }
          </ng-template>
          <input
            hlmComboboxChipInput
            [id]="inputId"
            [placeholder]="value().length ? '' : 'Buscar...'"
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
                    <span class="truncate text-xs text-muted-foreground">{{ option.detail }}</span>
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
  `,
})
export class OptionList {
  readonly label = input.required<string>();
  readonly value = model<Option[]>([]);
  readonly fetchOptions = input.required<(search: string) => Promise<Option[]>>();
  /** Lo que se crea, como «escritor»: sin él no se ofrece crear. */
  readonly createLabel = input<string>();
  /** Se eligió «Crear …», con el texto buscado. */
  readonly create = output<string>();

  protected readonly inputId = `option-list-${nextId++}`;
  protected readonly icons = { create: lucidePlus };

  /** Filtra el backend: aquí se muestran todas las que llegan. */
  protected readonly all = () => true;
  protected readonly toLabel = (option: Option) => option.label;
  protected readonly sameId = (a: Option, b?: Option | null) => a.id === b?.id;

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
