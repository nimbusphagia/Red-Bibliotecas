import { Component } from '@angular/core';
import { PageHeader } from '../../layout/page-header';

/** Inicio provisional del área de biblioteca. */
@Component({
  selector: 'app-library-home',
  imports: [PageHeader],
  template: `
    <app-page-header title="Biblioteca" description="Bibliotecarios y staff" />
    <p>Próximamente: catálogo, préstamos y socios.</p>
  `,
})
export class LibraryHome {}
