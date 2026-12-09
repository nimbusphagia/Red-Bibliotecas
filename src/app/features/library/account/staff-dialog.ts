import { Component, inject, signal } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { isConflict, saver } from '../../../shared/forms/saver';
import {
  FULL_NAME_MAX,
  PASSWORD_MAX,
  PASSWORD_MIN,
  USERNAME_MAX,
  type StaffAccount,
} from './staff';
import { StaffService } from './staff.service';

export type StaffDialogData =
  | { mode: 'create' }
  | { mode: 'rename'; account: StaffAccount }
  | { mode: 'reset'; account: StaffAccount }
  | { mode: 'deactivate'; account: StaffAccount };

const TITLES = {
  create: 'Nueva cuenta',
  rename: 'Editar nombre',
  reset: 'Restablecer contraseña',
  deactivate: 'Desactivar cuenta',
} as const;

const ACTIONS = {
  create: 'Crear',
  rename: 'Guardar',
  reset: 'Restablecer',
  deactivate: 'Desactivar',
} as const;

const describe = (data: StaffDialogData) => {
  switch (data.mode) {
    case 'create':
      return 'Tendrá que cambiar la contraseña al ingresar por primera vez.';
    case 'reset':
      return `${data.account.fullName} tendrá que cambiarla al ingresar. Se cerrarán sus sesiones abiertas.`;
    case 'deactivate':
      return `${data.account.fullName} ya no podrá ingresar y se cerrarán sus sesiones abiertas. Puedes volver a activarla cuando quieras.`;
    default:
      return undefined;
  }
};

/**
 * Diálogo para crear una cuenta del personal, cambiarle el nombre, darle una clave temporal o
 * confirmar que se desactiva: `inject(HlmDialogService).open(StaffDialog, { context })`. Las
 * cuentas nuevas y las restablecidas tienen que cambiar la clave al ingresar. Se cierra con
 * `true` si se guardó.
 */
@Component({
  selector: 'app-staff-dialog',
  imports: [HlmButtonImports, HlmDialogImports, HlmFieldImports, HlmInputImports],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">{{ title }}</h2>
      @if (description; as d) {
        <p hlmDialogDescription>{{ d }}</p>
      }
    </div>

    <form id="staff-form" novalidate (submit)="$event.preventDefault(); save()">
      <div hlmFieldGroup class="gap-5">
        @if (asks.name) {
          @let noName = submitted() && !fullName().trim();
          <div hlmField [forceInvalid]="noName">
            <label hlmFieldLabel for="staff-form-name">Nombre completo</label>
            <input
              #nameBox
              hlmInput
              id="staff-form-name"
              placeholder="María Pérez"
              autocomplete="off"
              [attr.maxlength]="limits.fullName"
              [forceInvalid]="noName"
              [value]="fullName()"
              (input)="fullName.set(nameBox.value)"
            />
            <hlm-field-error [forceShow]="noName">Ingresa el nombre.</hlm-field-error>
          </div>
        }

        @if (asks.username) {
          @let noUsername = submitted() && !username().trim();
          <div hlmField [forceInvalid]="noUsername">
            <label hlmFieldLabel for="staff-form-username">Usuario</label>
            <input
              #usernameBox
              hlmInput
              id="staff-form-username"
              placeholder="mperez"
              autocomplete="off"
              autocapitalize="none"
              spellcheck="false"
              [attr.maxlength]="limits.username"
              [forceInvalid]="noUsername"
              [value]="username()"
              (input)="username.set(usernameBox.value)"
            />
            <hlm-field-error [forceShow]="noUsername">Ingresa el usuario.</hlm-field-error>
          </div>
        }

        @if (asks.password) {
          @let shortPassword = submitted() && password().length < limits.passwordMin;
          <div hlmField [forceInvalid]="shortPassword">
            <!-- El mínimo, junto al label; en rojo si no se cumple. -->
            <div class="flex items-center justify-between gap-2">
              <label hlmFieldLabel for="staff-form-password">Contraseña temporal</label>
              <span
                id="staff-form-password-hint"
                class="text-xs"
                [class]="shortPassword ? 'text-destructive' : 'text-muted-foreground'"
                [attr.aria-live]="shortPassword ? 'polite' : null"
              >
                Mínimo {{ limits.passwordMin }} caracteres
              </span>
            </div>
            <input
              #passwordBox
              hlmInput
              id="staff-form-password"
              type="password"
              autocomplete="new-password"
              placeholder="••••••••"
              aria-describedby="staff-form-password-hint"
              [attr.maxlength]="limits.passwordMax"
              [forceInvalid]="shortPassword"
              [value]="password()"
              (input)="password.set(passwordBox.value)"
            />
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
        form="staff-form"
        [variant]="data.mode === 'deactivate' ? 'destructive' : 'default'"
        [disabled]="submission.saving()"
        [attr.aria-busy]="submission.saving()"
      >
        {{ action }}
      </button>
    </div>
  `,
})
export class StaffDialog {
  protected readonly data = injectBrnDialogContext<StaffDialogData>();
  private readonly service = inject(StaffService);
  protected readonly ref = inject<BrnDialogRef<boolean>>(BrnDialogRef);

  protected readonly title = TITLES[this.data.mode];
  protected readonly action = ACTIONS[this.data.mode];
  protected readonly description = describe(this.data);
  protected readonly asks = {
    name: this.data.mode === 'create' || this.data.mode === 'rename',
    username: this.data.mode === 'create',
    password: this.data.mode === 'create' || this.data.mode === 'reset',
  };
  protected readonly limits = {
    fullName: FULL_NAME_MAX,
    username: USERNAME_MAX,
    passwordMin: PASSWORD_MIN,
    passwordMax: PASSWORD_MAX,
  };

  protected readonly fullName = signal(
    this.data.mode === 'rename' ? this.data.account.fullName : '',
  );
  protected readonly username = signal('');
  protected readonly password = signal('');

  /** Los errores de los campos salen al intentar guardar. */
  protected readonly submitted = signal(false);
  protected readonly submission = saver();

  protected async save() {
    this.submitted.set(true);
    const fullName = this.fullName().trim();
    const username = this.username().trim();
    const password = this.password();
    if (this.asks.name && !fullName) return;
    if (this.asks.username && !username) return;
    if (this.asks.password && password.length < PASSWORD_MIN) return;

    const data = this.data;
    const saved = await this.submission.run(
      () => {
        switch (data.mode) {
          case 'create':
            return this.service.create({ username, fullName, password });
          case 'rename':
            return this.service.rename(data.account.id, fullName);
          case 'reset':
            return this.service.resetPassword(data.account.id, password);
          case 'deactivate':
            return this.service.setActive(data.account.id, false);
        }
      },
      (error) =>
        data.mode === 'create' && isConflict(error)
          ? 'Ya existe una cuenta con ese usuario.'
          : 'No se pudo guardar. Intenta de nuevo.',
    );
    if (saved) this.ref.close(true);
  }
}
