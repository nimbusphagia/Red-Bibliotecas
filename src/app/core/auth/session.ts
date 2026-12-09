import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, resource, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Account } from './account';

/**
 * Sesión con SpringLMS: cookie de sesión + token CSRF en la cookie
 * `XSRF-TOKEN`, que HttpClient devuelve solo en `X-XSRF-TOKEN`.
 * El backend entrega ese token en cualquier respuesta, incluso un 401, así
 * que `restore()` (que corre antes de mostrar el login) ya deja todo listo
 * para el POST de login.
 */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  private readonly current = signal<Account | null>(null);
  private restoring: Promise<Account | null> | null = null;

  readonly account = this.current.asReadonly();

  /** La demo pública no pudo abrir la sesión: se está restableciendo o hubo demasiados intentos. */
  readonly demoUnavailable = signal(false);

  /** La institución de la cuenta; las cuentas de plataforma no tienen. */
  readonly institution = resource({
    params: () => this.current()?.institutionId ?? undefined,
    loader: ({ params }) =>
      firstValueFrom(this.http.get<{ name: string }>(`/api/institutions/${params}`)),
  });

  /** La institución de la cuenta, para las rutas de su API; la de plataforma no tiene. */
  institutionId(): number {
    const id = this.current()?.institutionId;
    if (id == null) throw new Error('La cuenta no pertenece a una institución');
    return id;
  }

  /**
   * Pregunta al backend quién es el usuario; sin sesión, intenta entrar a la
   * demo. Una vez: los guards esperan a esto.
   */
  restore(): Promise<Account | null> {
    this.restoring ??= firstValueFrom(this.http.get<Account>('/api/auth/me')).then(
      (account) => this.set(account),
      () => this.enterDemo(),
    );
    return this.restoring;
  }

  async login(username: string, password: string): Promise<Account> {
    const account = await firstValueFrom(
      this.http.post<Account>('/api/auth/login', { username, password }),
    );
    this.restoring = Promise.resolve(this.set(account));
    return account;
  }

  /** El backend actualiza la sesión al momento: ya no hace falta volver a ingresar. */
  async changePassword(currentPassword: string, newPassword: string): Promise<Account> {
    const account = await firstValueFrom(
      this.http.post<Account>('/api/auth/password', { currentPassword, newPassword }),
    );
    this.restoring = Promise.resolve(this.set(account));
    return account;
  }

  /** No falla: aunque el backend no responda, la sesión local se borra igual. */
  async logout() {
    await firstValueFrom(this.http.post('/api/auth/logout', null)).catch(() => undefined);
    this.clear();
  }

  /**
   * Olvida la cuenta sin llamar al backend (p. ej. la sesión venció). El
   * próximo `restore()` vuelve a preguntar, y así trae un token CSRF nuevo:
   * el logout borra el anterior.
   */
  clear() {
    this.current.set(null);
    this.restoring = null;
  }

  /**
   * En la demo pública no hay login: el backend abre la sesión en la cuenta
   * demo. Fuera de la demo responde 404 y se sigue al login.
   */
  private async enterDemo(): Promise<Account | null> {
    try {
      const account = await firstValueFrom(this.http.post<Account>('/api/auth/demo', null));
      this.demoUnavailable.set(false);
      return this.set(account);
    } catch (error) {
      this.demoUnavailable.set(
        error instanceof HttpErrorResponse && (error.status === 503 || error.status === 429),
      );
      return this.set(null);
    }
  }

  private set(account: Account | null) {
    this.current.set(account);
    return account;
  }
}
