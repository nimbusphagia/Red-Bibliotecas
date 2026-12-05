import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { VisitorService } from './visitor.service';

/**
 * Diálogo para registrar un visitante: `inject(HlmDialogService).open(NewVisitorDialog)`.
 * El grado solo se pide a los roles que lo llevan. Se cierra con `true` si se registró.
 */
@Component({
  selector: 'app-new-visitor-dialog',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">Nuevo visitante</h2>
    </div>

    <form id="new-visitor" novalidate (submit)="$event.preventDefault(); save()">
      <div hlmFieldGroup class="gap-5">
        @let noName = submitted() && !name().trim();
        <div hlmField [forceInvalid]="noName">
          <label hlmFieldLabel for="new-visitor-name">Nombre</label>
          <input
            #nameBox
            hlmInput
            id="new-visitor-name"
            autocomplete="off"
            maxlength="255"
            [forceInvalid]="noName"
            [value]="name()"
            (input)="name.set(nameBox.value)"
          />
          <hlm-field-error [forceShow]="noName">Ingresa el nombre.</hlm-field-error>
        </div>

        @let noRole = submitted() && !role();
        <div hlmField role="radiogroup" aria-labelledby="new-visitor-role" [forceInvalid]="noRole">
          <span hlmFieldLabel id="new-visitor-role">Rol</span>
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
                    [class]="
                      'h-7 px-2.5 hover:bg-accent hover:text-accent-foreground ' +
                      (checked
                        ? 'border-primary bg-accent text-accent-foreground'
                        : noRole
                          ? 'border-destructive text-foreground/80'
                          : 'border-foreground/35 text-foreground/80')
                    "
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
            <label hlmFieldLabel for="new-visitor-grade">Grado</label>
            <hlm-native-select
              class="w-full"
              selectId="new-visitor-grade"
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

    @if (error(); as message) {
      <p role="alert" class="text-sm text-destructive">{{ message }}</p>
    }

    <div hlmDialogFooter>
      <button hlmBtn type="button" variant="outline" (click)="ref.close()">Cancelar</button>
      <button hlmBtn type="submit" form="new-visitor" [disabled]="saving() || !options.hasValue()">
        Registrar
      </button>
    </div>
  `,
})
export class NewVisitorDialog {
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

  protected readonly name = signal('');
  /** Los ids, como texto: vacío es sin elegir. El rol empieza en estudiante (el que lleva grado). */
  protected readonly roleId = linkedSignal(() =>
    this.options.hasValue()
      ? (this.options.value().roles.find((r) => r.requiresGrade)?.id.toString() ?? '')
      : '',
  );
  protected readonly gradeId = signal('');
  protected readonly role = computed(() =>
    this.options.hasValue()
      ? this.options.value().roles.find((r) => r.id.toString() === this.roleId())
      : undefined,
  );

  /** Los errores de los campos salen al intentar registrar. */
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected async save() {
    this.submitted.set(true);
    const name = this.name().trim();
    const role = this.role();
    const gradeId = role?.requiresGrade ? Number(this.gradeId()) : null;
    if (!name || !role || gradeId === 0 || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    try {
      await this.service.create({ name, roleId: role.id, gradeId });
      this.ref.close(true);
    } catch (error) {
      const taken = error instanceof HttpErrorResponse && error.status === 409;
      this.error.set(
        taken
          ? `Ya hay un visitante activo con ese nombre${role.requiresGrade ? ' en ese grado' : ''}.`
          : 'No se pudo registrar al visitante. Intenta de nuevo.',
      );
    } finally {
      this.saving.set(false);
    }
  }
}
