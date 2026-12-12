import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { ApplicationConfig, Provider, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { AuthProvider } from './core/auth/auth-provider';
import { CognitoAuthProvider } from './core/auth/cognito-auth.provider';
import { RUNTIME_CONFIG, RuntimeConfig } from './core/config/runtime-config';
import { LocalAuthProvider } from './core/auth/local-auth.provider';
import { authInterceptor, errorInterceptor } from './core/http/interceptors';
import { routes } from './app.routes';

registerLocaleData(localeEs);

function authProvider(config: RuntimeConfig): Provider {
  return config.authMode === 'cognito'
    ? { provide: AuthProvider, useClass: CognitoAuthProvider }
    : { provide: AuthProvider, useClass: LocalAuthProvider };
}

export function createAppConfig(runtimeConfig: RuntimeConfig): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideRouter(routes, withComponentInputBinding()),
      provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
      { provide: RUNTIME_CONFIG, useValue: runtimeConfig },
      authProvider(runtimeConfig),
    ],
  };
}
