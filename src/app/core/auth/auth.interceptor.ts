import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { CHANGE_PASSWORD_PATH, LOGIN_PATH } from './account';
import { Session } from './session';

// Su 401 es una respuesta esperada (sin sesión / clave incorrecta), no una sesión vencida.
const AUTH_URLS = ['/api/auth/me', '/api/auth/login', '/api/auth/demo'];

const isPasswordChangeRequired = (error: HttpErrorResponse) =>
  error.status === 403 &&
  (error.error as { code?: string } | null)?.code === 'PASSWORD_CHANGE_REQUIRED';

/**
 * Si la sesión venció a mitad de uso, vuelve al login. Si el backend exige
 * cambiar la clave, va a cambiarla.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(Session);
  const router = inject(Router);
  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        if (error.status === 401 && !AUTH_URLS.includes(req.url)) {
          session.clear();
          void router.navigateByUrl(LOGIN_PATH);
        } else if (isPasswordChangeRequired(error)) {
          // La cuenta guardada dice que no hace falta; `restore()` trae la verdadera.
          session.clear();
          void router.navigateByUrl(CHANGE_PASSWORD_PATH);
        }
      }
      return throwError(() => error);
    }),
  );
};
