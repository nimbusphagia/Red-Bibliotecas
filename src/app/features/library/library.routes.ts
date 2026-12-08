import { Routes } from '@angular/router';
import { LIBRARY_NAV } from './navigation';

const home = () => import('./home/home-page').then((m) => m.HomePage);

/** Bibliotecarios y staff de una institución. */
export const libraryRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('../../layout/app-layout').then((m) => m.AppLayout),
    data: { nav: LIBRARY_NAV },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      { path: 'inicio', loadComponent: home },
      {
        path: 'libros',
        loadComponent: () => import('./books/book-list').then((m) => m.BookList),
      },
      {
        path: 'libros/nuevo',
        loadComponent: () => import('./books/new-book-page').then((m) => m.NewBookPage),
      },
      {
        path: 'libros/tejuelos',
        loadComponent: () => import('./labels/label-page').then((m) => m.LabelPage),
      },
      {
        path: 'libros/reorganizar',
        loadComponent: () => import('./reorganize/reorganize-page').then((m) => m.ReorganizePage),
      },
      {
        path: 'libros/estantes',
        loadComponent: () => import('./shelves/shelf-list').then((m) => m.ShelfList),
      },
      {
        path: 'libros/estantes/:id',
        loadComponent: () => import('./shelves/shelf-list').then((m) => m.ShelfList),
      },
      {
        path: 'libros/:id/editar',
        loadComponent: () => import('./books/book-edit-page').then((m) => m.BookEditPage),
      },
      {
        path: 'libros/:id',
        loadComponent: () => import('./books/book-page').then((m) => m.BookPage),
      },
      {
        path: 'prestamos',
        loadComponent: () => import('./loans/loan-list').then((m) => m.LoanList),
      },
      {
        path: 'prestamos/nuevo',
        loadComponent: () => import('./loans/new-loan-page').then((m) => m.NewLoanPage),
      },
      {
        path: 'prestamos/visitantes',
        loadComponent: () => import('./visitors/visitor-list').then((m) => m.VisitorList),
      },
      {
        path: 'prestamos/visitantes/:id',
        loadComponent: () => import('./visitors/visitor-page').then((m) => m.VisitorPage),
      },
      {
        path: 'inventario',
        loadComponent: () => import('./inventory/movement-list').then((m) => m.MovementList),
      },
      // Temporal: bloqueadas mientras se arma la entrada; vuelven al historial. Antes de
      // `inventario/:id` para que no caigan ahí. Sus páginas: `StockEntryPage` y `EntryBookPage`.
      { path: 'inventario/entrada', pathMatch: 'full', redirectTo: 'inventario' },
      { path: 'inventario/entrada/nuevo', redirectTo: 'inventario' },
      {
        path: 'inventario/salida',
        loadComponent: () => import('./inventory/stock-exit-page').then((m) => m.StockExitPage),
      },
      {
        path: 'inventario/:id',
        loadComponent: () => import('./inventory/movement-list').then((m) => m.MovementList),
      },
      {
        path: 'cuenta',
        loadComponent: () => import('./account/account-page').then((m) => m.AccountPage),
      },
      {
        path: 'ayuda',
        loadComponent: () => import('./help/help-page').then((m) => m.HelpPage),
      },
      {
        path: 'ayuda/:tema',
        loadComponent: () => import('./help/help-article').then((m) => m.HelpArticle),
      },
      // Temporal: las secciones que todavía no existen muestran el inicio.
      { path: '**', loadComponent: home },
    ],
  },
];
