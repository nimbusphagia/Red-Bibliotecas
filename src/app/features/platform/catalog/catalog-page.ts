import { Component } from '@angular/core';
import { PageHeader } from '../../../layout/page-header';

/** Catálogo de la plataforma. Provisional. */
@Component({
  selector: 'app-catalog-page',
  imports: [PageHeader],
  template: `
    <app-page-header title="Catálogo" />
    <p>Próximamente: catálogo compartido de obras de la red.</p>
  `,
})
export class CatalogPage {}
