import {
  afterNextRender,
  booleanAttribute,
  Component,
  computed,
  type ElementRef,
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
import { lucidePlus, lucideSearch, lucideX } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { FieldIcon } from '../ui/field-icon';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import type { Option } from '../models';
import { debounced } from '../utils/debounced';

let nextId = 0;

/**
 * Busca opciones en el backend y elige una:
 * `<app-option-search label="Autor" [(value)]="author" [fetchOptions]="search" />`.
 * Al enfocar muestra las primeras opciones (búsqueda vacía); al escribir
 * pide al backend con el texto. Con `createLabel`, la lista termina en «Crear …»,
 * que avisa con `create` y el texto buscado. Provisional, hasta usar el combobox
 * de spartan.
 */
@Component({
  selector: 'app-option-search',
  imports: [FieldIcon, HlmButtonImports, HlmFieldImports, HlmInputGroupImports, NgIcon],
  host: { class: 'block' },
  template: `
    <div hlmField class="gap-2" (focusout)="onFocusOut($event)">
      <label hlmFieldLabel [for]="inputId" [class.sr-only]="hideLabel()">
        @if (icon(); as icon) {
          <app-field-icon [svg]="icon" [filled]="!!value()" [hue]="iconHue()" />
        }
        {{ label() }}
        @if (required()) {
          <span class="text-destructive" aria-hidden="true">*</span>
          <span class="sr-only">(obligatorio)</span>
        }
      </label>
      @if (value(); as selected) {
        <div
          class="flex h-9 items-center gap-2 rounded-md border border-input ps-3 pe-1 shadow-xs dark:bg-input/30"
        >
          <span class="flex-1 truncate">{{ selected.label }}</span>
          <button
            hlmBtn
            type="button"
            variant="ghost"
            size="icon-sm"
            [attr.aria-label]="'Quitar ' + label().toLowerCase()"
            (click)="value.set(null)"
          >
            <ng-icon [svg]="icons.clear" />
          </button>
        </div>
      } @else {
        <!-- La lista flota sobre lo de abajo en vez de empujarlo. -->
        <div class="relative">
          <div hlmInputGroup>
            <input
              #box
              hlmInputGroupInput
              type="search"
              [placeholder]="placeholder()"
              autocomplete="off"
              [id]="inputId"
              [disabled]="disabled()"
              [attr.aria-expanded]="open()"
              [value]="search()"
              (focus)="show()"
              (input)="search.set(box.value); show()"
            />
            <div hlmInputGroupAddon>
              <ng-icon [svg]="icons.search" />
            </div>
          </div>
          @if (open()) {
            <div
              class="absolute inset-x-0 top-full z-50 mt-2 max-h-48 overflow-y-auto rounded-md border bg-muted p-1 shadow-md"
            >
              @if (pending()) {
                <p role="status" class="px-2 py-1.5 text-muted-foreground">Buscando...</p>
              } @else if (results.error()) {
                <p role="alert" class="px-2 py-1.5 text-destructive">No se pudo buscar</p>
              } @else {
                <ul>
                  @for (option of results.value(); track option.id) {
                    <li>
                      <button
                        type="button"
                        class="flex w-full items-baseline gap-2 rounded-sm px-2 py-1.5 text-start hover:bg-foreground/10 focus-visible:bg-foreground/10 focus-visible:outline-none"
                        (click)="pick(option)"
                      >
                        <span class="truncate">{{ option.label }}</span>
                        @if (option.detail) {
                          <span class="truncate text-xs text-muted-foreground">
                            {{ option.detail }}
                          </span>
                        }
                      </button>
                    </li>
                  } @empty {
                    @if (!createLabel()) {
                      <li class="px-2 py-1.5 text-muted-foreground">Sin resultados</li>
                    }
                  }
                  @if (createLabel(); as what) {
                    @let text = search().trim();
                    <li>
                      <button
                        type="button"
                        class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-start hover:bg-foreground/10 focus-visible:bg-foreground/10 focus-visible:outline-none"
                        (click)="startCreate(text)"
                      >
                        <ng-icon [svg]="icons.create" class="shrink-0 text-muted-foreground" />
                        <span class="truncate">
                          {{ text ? 'Crear ' + what + ' «' + text + '»' : 'Crear ' + what + '…' }}
                        </span>
                      </button>
                    </li>
                  }
                </ul>
              }
            </div>
          }
        </div>
      }
      <hlm-field-error [forceShow]="!!error()">{{ error() }}</hlm-field-error>
    </div>
  `,
})
export class OptionSearch<Id extends string | number = number> implements OnInit {
  readonly label = input.required<string>();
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
  readonly value = model<Option<Id> | null>(null);
  readonly fetchOptions = input.required<(search: string) => Promise<Option<Id>[]>>();
  /** Solo bloquea la búsqueda: una opción ya elegida se puede quitar. */
  readonly disabled = input(false);
  /** Para elegir varias: avisa con `picked` y vuelve a quedar vacío. */
  readonly clearOnPick = input(false, { transform: booleanAttribute });
  readonly picked = output<Option<Id>>();
  /** Lo que se crea, como «editorial»: sin él no se ofrece crear. */
  readonly createLabel = input<string>();
  /** Se eligió «Crear …», con el texto buscado. */
  readonly create = output<string>();
  /** El label solo para lectores de pantalla, cuando quien lo usa ya lo muestra. */
  readonly hideLabel = input(false, { transform: booleanAttribute });
  /** Al aparecer, entra con el foco en el buscador y la lista abierta. */
  readonly autoOpen = input(false, { transform: booleanAttribute });
  /** El foco salió del campo. */
  readonly done = output();

  private readonly injector = inject(Injector);
  private readonly box = viewChild<ElementRef<HTMLInputElement>>('box');

  ngOnInit() {
    if (!this.autoOpen()) return;
    afterNextRender(() => this.box()?.nativeElement.focus(), { injector: this.injector });
  }

  protected readonly inputId = `option-search-${nextId++}`;
  protected readonly icons = { search: lucideSearch, clear: lucideX, create: lucidePlus };

  /** Lista visible; no se pide nada hasta abrirla la primera vez. */
  protected readonly open = signal(false);
  private readonly opened = signal(false);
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

  /** `opened` queda en true: al volver a abrir se reutilizan los resultados. */
  protected show() {
    this.open.set(true);
    this.opened.set(true);
  }

  protected onFocusOut(event: FocusEvent) {
    const container = event.currentTarget as HTMLElement;
    if (container.contains(event.relatedTarget as Node | null)) return;
    this.open.set(false);
    this.done.emit();
  }

  protected startCreate(text: string) {
    this.create.emit(text);
    this.search.set('');
    this.open.set(false);
  }

  protected pick(option: Option<Id>) {
    this.picked.emit(option);
    if (!this.clearOnPick()) this.value.set(option);
    this.search.set('');
    this.open.set(false);
  }
}
