import { Routes } from '@angular/router';
import { PLATFORM_NAV } from './navigation';

const home = () => import('./platform-home').then((m) => m.PlatformHome);

/** Equipo de la plataforma: instituciones y su configuración. */
export const platformRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('../../layout/app-layout').then((m) => m.AppLayout),
    data: { nav: PLATFORM_NAV },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      { path: 'inicio', loadComponent: home },
      {
        path: 'instituciones',
        loadComponent: () =>
          import('./institutions/institution-setup').then((m) => m.InstitutionSetup),
      },
      {
        path: 'catalogo',
        loadComponent: () => import('./catalog/catalog-page').then((m) => m.CatalogPage),
      },
      {
        path: 'clasificacion',
        loadComponent: () =>
          import('./classification/classification-page').then((m) => m.ClassificationPage),
      },
      // La misma que en la biblioteca, sin lo que es de una institución.
      {
        path: 'cuenta',
        loadComponent: () => import('../library/account/account-page').then((m) => m.AccountPage),
      },
      // Temporal: las secciones que todavía no existen muestran el inicio.
      { path: '**', loadComponent: home },
    ],
  },
];
