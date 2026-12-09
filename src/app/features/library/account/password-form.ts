import { Component, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  minLength,
  required,
  submit,
  validate,
  type FieldTree,
} from '@angular/forms/signals';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { Session } from '../../../core/auth/session';
import { passwordChangeError } from '../../auth/change-password';
import { PASSWORD_MIN } from './staff';

const EMPTY = { currentPassword: '', newPassword: '', confirmation: '' };

/**
 * Cambio de la propia contraseña, dentro de la página de la cuenta. La sesión sigue abierta:
 * el backend la actualiza al momento. El cambio obligatorio (clave temporal) va en su página.
 */
@Component({
  selector: 'app-password-form',
  imports: [FormField, HlmButtonImports, HlmFieldImports, HlmInputImports],
  template: `
    <form novalidate (submit)="$event.preventDefault(); change()">
      <div hlmFieldGroup class="gap-4">
        <div hlmField [forceInvalid]="!!error(form.currentPassword)">
          <label hlmFieldLabel for="account-current-password">Contraseña actual</label>
          <input
            hlmInput
            id="account-current-password"
            type="password"
            autocomplete="current-password"
            [formField]="form.currentPassword"
          />
          <hlm-field-error [forceShow]="!!error(form.currentPassword)">
            {{ error(form.currentPassword) }}
          </hlm-field-error>
        </div>

        <div hlmField [forceInvalid]="!!error(form.newPassword)">
          <label hlmFieldLabel for="account-new-password">Nueva contraseña</label>
          <input
            hlmInput
            id="account-new-password"
            type="password"
            autocomplete="new-password"
            [formField]="form.newPassword"
          />
          @if (error(form.newPassword); as e) {
            <hlm-field-error [forceShow]="true">{{ e }}</hlm-field-error>
          } @else {
            <p hlmFieldDescription>Mínimo {{ min }} caracteres.</p>
          }
        </div>

        <div hlmField [forceInvalid]="!!error(form.confirmation)">
          <label hlmFieldLabel for="account-confirmation">Repite la nueva contraseña</label>
          <input
            hlmInput
            id="account-confirmation"
            type="password"
            autocomplete="new-password"
            [formField]="form.confirmation"
          />
          <hlm-field-error [forceShow]="!!error(form.confirmation)">
            {{ error(form.confirmation) }}
          </hlm-field-error>
        </div>

        @if (formError(); as message) {
          <p role="alert" class="text-sm text-destructive">{{ message }}</p>
        } @else if (changed()) {
          <p role="status" class="text-sm text-muted-foreground">Contraseña actualizada.</p>
        }

        <div>
          <button
            hlmBtn
            type="submit"
            [disabled]="form().submitting()"
            [attr.aria-busy]="form().submitting()"
          >
            Cambiar contraseña
          </button>
        </div>
      </div>
    </form>
  `,
})
export class PasswordForm {
  private readonly session = inject(Session);

  protected readonly min = PASSWORD_MIN;
  protected readonly formError = signal<string | null>(null);
  protected readonly changed = signal(false);

  private readonly model = signal(EMPTY);
  protected readonly form = form(this.model, (f) => {
    required(f.currentPassword, { message: 'Ingresa tu contraseña actual' });
    required(f.newPassword, { message: 'Ingresa la nueva contraseña' });
    minLength(f.newPassword, PASSWORD_MIN, { message: `Mínimo ${PASSWORD_MIN} caracteres` });
    validate(f.confirmation, ({ value, valueOf }) =>
      value() === valueOf(f.newPassword)
        ? undefined
        : { kind: 'mismatch', message: 'Las contraseñas no coinciden' },
    );
  });

  /** Primer error del campo, ya tocado. */
  protected error(field: FieldTree<unknown>): string | null {
    const state = field();
    if (!state.touched() || !state.invalid()) return null;
    return state.errors().find((e) => e.message)?.message ?? null;
  }

  protected change() {
    this.formError.set(null);
    this.changed.set(false);
    void submit(this.form, async (f) => {
      const { currentPassword, newPassword } = f().value();
      try {
        await this.session.changePassword(currentPassword, newPassword);
        this.model.set(EMPTY);
        this.form().reset();
        this.changed.set(true);
      } catch (error) {
        this.formError.set(passwordChangeError(error));
      }
      return undefined;
    });
  }
}
