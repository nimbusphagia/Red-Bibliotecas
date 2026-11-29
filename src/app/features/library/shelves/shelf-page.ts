import { Component } from '@angular/core';
import { PageHeader } from '../../../layout/page-header';

/** Página de un estante (`organizacion/estantes/:id`); de momento, vacía. */
@Component({
  selector: 'app-shelf-page',
  imports: [PageHeader],
  host: { class: 'flex flex-col gap-6' },
  template: `<app-page-header title="Estante" />`,
})
export class ShelfPage {}
