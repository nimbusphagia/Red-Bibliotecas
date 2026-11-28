import { Routes } from '@angular/router';

const home = () => import('./platform-home').then((m) => m.PlatformHome);

/** Equipo de la plataforma: instituciones y su configuración. */
export const platformRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./platform-shell').then((m) => m.PlatformShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      { path: 'inicio', loadComponent: home },
      // Temporal: las secciones que todavía no existen muestran el inicio.
      { path: '**', loadComponent: home },
    ],
  },
];
