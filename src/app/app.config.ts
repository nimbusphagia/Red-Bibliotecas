import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
// Directo, no por el barril: el barril arrastraría todos los componentes al bundle inicial.
import { provideDialogDefaults } from './shared/components/base/dialog';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // El token CSRF (cookie XSRF-TOKEN → header X-XSRF-TOKEN) usa los nombres
    // por defecto de Angular, que son los mismos de Spring.
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    provideDialogDefaults(),
  ],
};
