import { Component } from '@angular/core';
import { PageHeader, Panel, Text } from '../../../shared/components';

/** Catálogo de la plataforma. Provisional. */
@Component({
  selector: 'app-catalog-page',
  imports: [PageHeader, Panel, Text],
  host: { class: 'flex flex-col gap-6 p-8' },
  template: `
    <app-page-header title="Catálogo" />
    <app-panel title="Próximamente">
      <p appText="item">Catálogo compartido de obras de la red.</p>
    </app-panel>
  `,
})
export class CatalogPage {}
