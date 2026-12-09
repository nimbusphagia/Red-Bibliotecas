import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { isConflict, saver } from '../../../shared/forms/saver';
import { ToggleChip } from '../../../shared/ui/toggle-chip';
import type { Visitor } from './visitor';
import { VisitorService } from './visitor.service';

export interface VisitorDialogData {
  /** Sin él, uno nuevo. */
  visitor?: Visitor;
}

/**
 * Diálogo para registrar un visitante o, con `visitor`, editarlo:
 * `inject(HlmDialogService).open(VisitorDialog, { context })`. El grado solo se pide a los roles
 * que lo llevan. Se cierra con `true` si se guardó.
 */
@Component({
  selector: 'app-visitor-dialog',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    ToggleChip,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">
        {{ data.visitor ? 'Editar visitante' : 'Nuevo visitante' }}
      </h2>
    </div>

    <form id="visitor-form" novalidate (submit)="$event.preventDefault(); save()">
      <div hlmFieldGroup class="gap-5">
        @let noName = submitted() && !name().trim();
        <div hlmField [forceInvalid]="noName">
          <label hlmFieldLabel for="visitor-form-name">Nombre</label>
          <input
            #nameBox
            hlmInput
            id="visitor-form-name"
            autocomplete="off"
            maxlength="255"
            [forceInvalid]="noName"
            [value]="name()"
            (input)="name.set(nameBox.value)"
          />
          <hlm-field-error [forceShow]="noName">Ingresa el nombre.</hlm-field-error>
        </div>

        @let noRole = submitted() && !role();
        <div hlmField role="radiogroup" aria-labelledby="visitor-form-role" [forceInvalid]="noRole">
          <span hlmFieldLabel id="visitor-form-role">Rol</span>
          <!-- Con error, \`value()\` lanza. -->
          @if (options.hasValue()) {
            <ul class="flex flex-wrap gap-2">
              @for (r of options.value().roles; track r.id) {
                @let checked = r.id.toString() === roleId();
                <li class="flex">
                  <button
                    hlmBadge
                    type="button"
                    variant="outline"
                    role="radio"
                    appToggleChip
                    [pressed]="checked"
                    [invalid]="noRole"
                    [attr.aria-checked]="checked"
                    (click)="roleId.set(r.id.toString())"
                  >
                    {{ r.label }}
                  </button>
                </li>
              }
            </ul>
          } @else {
            <p class="text-sm text-muted-foreground">{{ placeholder() }}</p>
          }
          <hlm-field-error [forceShow]="noRole">Elige un rol.</hlm-field-error>
        </div>

        @if (role()?.requiresGrade) {
          @let noGrade = submitted() && !gradeId();
          <div hlmField [forceInvalid]="noGrade">
            <label hlmFieldLabel for="visitor-form-grade">Grado</label>
            <hlm-native-select
              class="w-full"
              selectId="visitor-form-grade"
              [forceInvalid]="noGrade"
              [value]="gradeId()"
              (valueChange)="gradeId.set($event ?? '')"
            >
              <option hlmNativeSelectOption value="">Elige un grado</option>
              @for (g of options.value()?.grades; track g.id) {
                <option
                  hlmNativeSelectOption
                  [value]="g.id"
                  [selected]="g.id.toString() === gradeId()"
                >
                  {{ g.label }}
                </option>
              }
            </hlm-native-select>
            <hlm-field-error [forceShow]="noGrade">Elige un grado.</hlm-field-error>
          </div>
        }
      </div>
    </form>

    @if (submission.error(); as message) {
      <p role="alert" class="text-sm text-destructive">{{ message }}</p>
    }

    <div hlmDialogFooter>
      <button hlmBtn type="button" variant="outline" (click)="ref.close()">Cancelar</button>
      <button
        hlmBtn
        type="submit"
        form="visitor-form"
        [disabled]="submission.saving() || !options.hasValue()"
        [attr.aria-busy]="submission.saving()"
      >
        {{ data.visitor ? 'Guardar' : 'Registrar' }}
      </button>
    </div>
  `,
})
export class VisitorDialog {
  protected readonly data = injectBrnDialogContext<VisitorDialogData>();
  private readonly service = inject(VisitorService);
  protected readonly ref = inject<BrnDialogRef<boolean>>(BrnDialogRef);

  protected readonly options = resource({
    loader: async () => {
      const [roles, grades] = await Promise.all([this.service.roles(), this.service.grades()]);
      return { roles, grades };
    },
  });
  protected readonly placeholder = computed(() =>
    this.options.error() ? 'No se pudieron cargar los roles.' : 'Cargando…',
  );

  protected readonly name = signal(this.data.visitor?.name ?? '');
  /**
   * Los ids, como texto: vacío es sin elegir. El rol empieza en el del visitante o, si es nuevo,
   * en estudiante (el que lleva grado).
   */
  protected readonly roleId = linkedSignal(() =>
    this.data.visitor
      ? this.data.visitor.role.id.toString()
      : this.options.hasValue()
        ? (this.options
            .value()
            .roles.find((r) => r.requiresGrade)
            ?.id.toString() ?? '')
        : '',
  );
  protected readonly gradeId = signal(this.data.visitor?.grade?.id.toString() ?? '');
  protected readonly role = computed(() =>
    this.options.hasValue()
      ? this.options.value().roles.find((r) => r.id.toString() === this.roleId())
      : undefined,
  );

  /** Los errores de los campos salen al intentar registrar. */
  protected readonly submitted = signal(false);
  protected readonly submission = saver();

  protected async save() {
    this.submitted.set(true);
    const name = this.name().trim();
    const role = this.role();
    const gradeId = role?.requiresGrade ? Number(this.gradeId()) : null;
    if (!name || !role || gradeId === 0) return;
    const visitor = this.data.visitor;
    const form = { name, roleId: role.id, gradeId };
    const saved = await this.submission.run(
      () => (visitor ? this.service.edit(visitor.id, form) : this.service.create(form)),
      (error) =>
        isConflict(error)
          ? `Ya hay un visitante activo con ese nombre${role.requiresGrade ? ' en ese grado' : ''}.`
          : `No se pudo ${visitor ? 'guardar' : 'registrar'} al visitante. Intenta de nuevo.`,
    );
    if (saved) this.ref.close(true);
  }
}
