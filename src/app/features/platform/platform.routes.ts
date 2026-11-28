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
      // Temporal: las secciones que todavía no existen muestran el inicio.
      { path: '**', loadComponent: home },
    ],
  },
];
