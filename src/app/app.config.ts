import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { ApplicationConfig, Provider, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { environment } from '../environments/environment';
import { AuthProvider } from './core/auth/auth-provider';
import { LocalAuthProvider } from './core/auth/local-auth.provider';
import { authInterceptor, errorInterceptor } from './core/http/interceptors';
import { routes } from './app.routes';

registerLocaleData(localeEs);

function authProvider(): Provider {
  if (environment.authMode === 'cognito') {
    throw new Error('Cognito auth provider is not implemented yet.');
  }
  return { provide: AuthProvider, useClass: LocalAuthProvider };
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    authProvider(),
  ],
};
