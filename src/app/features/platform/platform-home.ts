import { Component } from '@angular/core';
import { PageHeader } from '../../layout/page-header';

/** Inicio provisional del área de plataforma. */
@Component({
  selector: 'app-platform-home',
  imports: [PageHeader],
  template: `
    <app-page-header title="Plataforma" description="Owner y admins" />
    <p>Próximamente: instituciones, planes y alta de administradores.</p>
  `,
})
export class PlatformHome {}
