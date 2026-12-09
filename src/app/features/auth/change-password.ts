import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { form, FormField, minLength, required, submit, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { homeOf, LOGIN_PATH } from '../../core/auth/account';
import { Session } from '../../core/auth/session';
import { FieldErrors } from '../../shared/forms/field-errors';

// SpringLMS responde 400 con el motivo en `detail` (clave actual incorrecta o repetida).
export const passwordChangeError = (error: unknown) => {
  if (!(error instanceof HttpErrorResponse)) return 'No se pudo conectar con el servidor.';
  const detail = (error.error as { detail?: string } | null)?.detail ?? '';
  if (/current password is incorrect/i.test(detail)) return 'La contraseña actual no es correcta';
  if (/must be different/i.test(detail)) return 'La nueva contraseña debe ser distinta a la actual';
  return detail || 'No se pudo cambiar la contraseña. Intenta de nuevo.';
};

/**
 * Cambio de contraseña. Las cuentas nuevas o con la clave restablecida llegan
 * aquí obligadas: el backend no les responde nada más hasta que la cambien.
 */
@Component({
  selector: 'app-change-password',
  imports: [FieldErrors, FormField, HlmButtonImports, HlmInputImports],
  template: `
    <h1>Cambia tu contraseña</h1>
    <p>
      @if (forced()) {
        Tu contraseña es temporal. Elige una nueva para continuar.
      } @else {
        {{ session.account()?.username }}
      }
    </p>

    <form novalidate (submit)="$event.preventDefault(); change()">
      <label for="current-password">Contraseña actual</label>
      <input
        hlmInput
        id="current-password"
        type="password"
        autocomplete="current-password"
        [formField]="form.currentPassword"
      />
      <app-field-errors [field]="form.currentPassword" />

      <label for="new-password">Nueva contraseña</label>
      <input
        hlmInput
        id="new-password"
        type="password"
        autocomplete="new-password"
        aria-describedby="new-password-hint"
        [formField]="form.newPassword"
      />
      <p id="new-password-hint">Mínimo 8 caracteres</p>
      <app-field-errors [field]="form.newPassword" />

      <label for="confirmation">Repite la nueva contraseña</label>
      <input
        hlmInput
        id="confirmation"
        type="password"
        autocomplete="new-password"
        [formField]="form.confirmation"
      />
      <app-field-errors [field]="form.confirmation" />

      @if (formError(); as error) {
        <p role="alert">{{ error }}</p>
      }
      <button
        hlmBtn
        type="submit"
        [disabled]="form().submitting()"
        [attr.aria-busy]="form().submitting()"
      >
        Cambiar contraseña
      </button>
      @if (forced()) {
        <button hlmBtn type="button" variant="ghost" (click)="logout()">Cerrar sesión</button>
      } @else {
        <button hlmBtn type="button" variant="ghost" (click)="back()">Volver</button>
      }
    </form>
  `,
})
export class ChangePassword {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly formError = signal<string | null>(null);
  protected readonly forced = computed(() => this.session.account()?.mustChangePassword ?? false);

  private readonly model = signal({ currentPassword: '', newPassword: '', confirmation: '' });
  protected readonly form = form(this.model, (f) => {
    required(f.currentPassword, { message: 'Ingresa tu contraseña actual' });
    required(f.newPassword, { message: 'Ingresa la nueva contraseña' });
    minLength(f.newPassword, 8, { message: 'Mínimo 8 caracteres' });
    validate(f.confirmation, ({ value, valueOf }) =>
      value() === valueOf(f.newPassword)
        ? undefined
        : { kind: 'mismatch', message: 'Las contraseñas no coinciden' },
    );
  });

  protected change() {
    this.formError.set(null);
    void submit(this.form, async (f) => {
      const { currentPassword, newPassword } = f().value();
      try {
        const account = await this.session.changePassword(currentPassword, newPassword);
        await this.router.navigateByUrl(homeOf(account));
      } catch (error) {
        this.formError.set(passwordChangeError(error));
      }
      return undefined;
    });
  }

  protected back() {
    const account = this.session.account();
    void this.router.navigateByUrl(account ? homeOf(account) : LOGIN_PATH);
  }

  protected async logout() {
    await this.session.logout();
    await this.router.navigateByUrl(LOGIN_PATH);
  }
}
