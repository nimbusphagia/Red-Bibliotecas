import { inject } from '@angular/core';
import { Router, type CanMatchFn } from '@angular/router';
import { areaOf, homeOf, LOGIN_PATH, type Area } from './account';
import { Session } from './session';

/**
 * Solo entra quien tiene sesión y pertenece al área. Sin sesión va al login
 * (que vuelve aquí después); con sesión de la otra área, a su inicio; con
 * clave temporal, a cambiarla (el backend rechaza todo lo demás).
 */
export const areaGuard =
  (area: Area): CanMatchFn =>
  async (_route, segments) => {
    const router = inject(Router);
    const account = await inject(Session).restore();
    if (!account) {
      const back = '/' + segments.map((s) => s.path).join('/');
      return router.createUrlTree([LOGIN_PATH], {
        queryParams: back === '/' ? {} : { volver: back },
      });
    }
    return (
      (!account.mustChangePassword && areaOf(account.role) === area) ||
      router.parseUrl(homeOf(account))
    );
  };

/** El login, solo sin sesión. */
export const guestGuard: CanMatchFn = async () => {
  const account = await inject(Session).restore();
  return !account || inject(Router).parseUrl(homeOf(account));
};

/** Cambiar la clave, con cualquier sesión abierta. */
export const accountGuard: CanMatchFn = async () => {
  const account = await inject(Session).restore();
  return !!account || inject(Router).parseUrl(LOGIN_PATH);
};
