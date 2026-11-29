import { Component } from '@angular/core';
import { PageHeader } from '../../../layout/page-header';

/** Clasificación de la plataforma. Provisional. */
@Component({
  selector: 'app-classification-page',
  imports: [PageHeader],
  template: `
    <app-page-header title="Clasificación" />
    <p>Próximamente: categorías y esquemas de clasificación.</p>
  `,
})
export class ClassificationPage {}
