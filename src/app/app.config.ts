import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { activityInterceptor } from './core/activity';
import { authInterceptor } from './core/auth/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // El token CSRF (cookie XSRF-TOKEN → header X-XSRF-TOKEN) usa los nombres
    // por defecto de Angular, que son los mismos de Spring.
    provideHttpClient(withFetch(), withInterceptors([activityInterceptor, authInterceptor])),
  ],
};
