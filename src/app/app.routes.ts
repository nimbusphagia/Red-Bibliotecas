import { Routes } from '@angular/router';
import { accountGuard, areaGuard, guestGuard } from './core/auth/guards';

// Cada área se carga aparte: el código de una no se descarga desde la otra.
// `canMatch` decide por rol: quien no pertenece al área va al inicio de la suya.
export const routes: Routes = [
  {
    path: 'ingresar',
    canMatch: [guestGuard],
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: 'cambiar-clave',
    canMatch: [accountGuard],
    loadComponent: () => import('./features/auth/change-password').then((m) => m.ChangePassword),
  },
  {
    path: 'plataforma',
    canMatch: [areaGuard('platform')],
    loadChildren: () => import('./features/platform/platform.routes').then((m) => m.platformRoutes),
  },
  // Temporal: vitrina de componentes hasta que existan las pantallas reales.
  { path: 'dev/ui', loadComponent: () => import('./dev/ui-preview').then((m) => m.UiPreview) },
  {
    path: '',
    canMatch: [areaGuard('library')],
    loadChildren: () => import('./features/library/library.routes').then((m) => m.libraryRoutes),
  },
];
