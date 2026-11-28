import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { form, FormField, minLength, required, submit, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { LucideKeyRound } from '@lucide/angular';
import { homeOf, LOGIN_PATH } from '../../core/auth/account';
import { Session } from '../../core/auth/session';
import { Button, FieldError, Icon, Panel, Text, TextField } from '../../shared/components';

// SpringLMS responde 400 con el motivo en `detail` (clave actual incorrecta o repetida).
const errorMessage = (error: unknown) => {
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
  imports: [Button, FieldError, FormField, Icon, Panel, Text, TextField],
  host: { class: 'flex min-h-dvh items-center justify-center p-4' },
  template: `
    <app-panel class="w-full max-w-sm">
      <div class="flex flex-col gap-6 p-3">
        <div class="flex flex-col items-center gap-2 text-center">
          <app-icon [icon]="icon" size="xl" stroke="sm" />
          <h1 appText="title">Cambia tu contraseña</h1>
          <p appText="caption">
            @if (forced()) {
              Tu contraseña es temporal. Elige una nueva para continuar.
            } @else {
              {{ session.account()?.username }}
            }
          </p>
        </div>
        <form class="flex flex-col gap-4" novalidate (submit)="$event.preventDefault(); change()">
          <app-text-field
            label="Contraseña actual"
            type="password"
            autocomplete="current-password"
            [formField]="form.currentPassword"
          />
          <app-text-field
            label="Nueva contraseña"
            type="password"
            autocomplete="new-password"
            helperText="Mínimo 8 caracteres"
            [formField]="form.newPassword"
          />
          <app-text-field
            label="Repite la nueva contraseña"
            type="password"
            autocomplete="new-password"
            [formField]="form.confirmation"
          />
          <app-field-error [message]="formError()" />
          <button
            app-button
            type="submit"
            variant="solid"
            size="lg"
            [loading]="form().submitting()"
          >
            Cambiar contraseña
          </button>
          @if (forced()) {
            <button app-button type="button" variant="ghost" (click)="logout()">
              Cerrar sesión
            </button>
          } @else {
            <button app-button type="button" variant="ghost" (click)="back()">Volver</button>
          }
        </form>
      </div>
    </app-panel>
  `,
})
export class ChangePassword {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly icon = LucideKeyRound;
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
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }

  protected back() {
    const account = this.session.account();
    void this.router.navigateByUrl(account ? homeOf(account) : LOGIN_PATH);
  }

  protected async logout() {
    await this.session.logout().catch(() => undefined);
    await this.router.navigateByUrl(LOGIN_PATH);
  }
}
