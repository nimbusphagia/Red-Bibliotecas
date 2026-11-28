import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { LOGIN_PATH } from './account';
import { Session } from './session';

// Su 401 es una respuesta esperada (sin sesión / clave incorrecta), no una sesión vencida.
const AUTH_URLS = ['/api/auth/me', '/api/auth/login'];

/** Si la sesión venció a mitad de uso, vuelve al login. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(Session);
  const router = inject(Router);
  return next(req).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !AUTH_URLS.includes(req.url)
      ) {
        session.clear();
        void router.navigateByUrl(LOGIN_PATH);
      }
      return throwError(() => error);
    }),
  );
};
