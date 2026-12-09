import type { HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

/**
 * Si la app está esperando: al backend (cada llamada tarda lo que tarda la red) o a una
 * navegación, que espera a sus guards. La barra de progreso de arriba lo muestra.
 */
@Injectable({ providedIn: 'root' })
export class Activity {
  private readonly requests = signal(0);
  private readonly router = inject(Router);

  readonly busy = computed(() => this.requests() > 0 || this.router.currentNavigation() !== null);

  track() {
    this.requests.update((n) => n + 1);
    return () => this.requests.update((n) => n - 1);
  }
}

/** Cuenta las llamadas en curso, terminen bien, mal o se cancelen. */
export const activityInterceptor: HttpInterceptorFn = (req, next) => {
  const done = inject(Activity).track();
  return next(req).pipe(finalize(done));
};
