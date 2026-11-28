import { Component } from '@angular/core';
import { PageHeader, Panel, Text } from '../../../shared/components';

/** Clasificación de la plataforma. Provisional. */
@Component({
  selector: 'app-classification-page',
  imports: [PageHeader, Panel, Text],
  host: { class: 'flex flex-col gap-6 p-8' },
  template: `
    <app-page-header title="Clasificación" />
    <app-panel title="Próximamente">
      <p appText="item">Categorías y esquemas de clasificación.</p>
    </app-panel>
  `,
})
export class ClassificationPage {}
