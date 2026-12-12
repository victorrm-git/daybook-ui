import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { I18nService } from '../i18n/i18n.service';
import { ApiError, FieldError } from './api-error';

const LOCAL_AUTH_PATH = '/local-auth/';

function isApiRequest(url: string): boolean {
  return url.startsWith(environment.apiUrl) && !url.includes(LOCAL_AUTH_PATH);
}

/** Adds the access token (refreshed if needed) and the UI language to API calls. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isApiRequest(request.url)) {
    return next(request);
  }
  const auth = inject(AuthService);
  const language = inject(I18nService).language();
  return from(auth.getAccessToken()).pipe(
    switchMap((token) =>
      next(
        token
          ? request.clone({ setHeaders: { Authorization: `Bearer ${token}`, 'Accept-Language': language } })
          : request,
      ),
    ),
  );
};

/** Converts ProblemDetail responses into ApiError and signs out on 401. */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || !isApiRequest(request.url)) {
        return throwError(() => error);
      }
      if (error.status === 401) {
        void auth.signOut();
      }
      const body = (error.error ?? {}) as { code?: string; detail?: string; errors?: FieldError[] } & Record<
        string,
        unknown
      >;
      const code = body.code ?? (error.status === 0 ? 'NETWORK_ERROR' : 'UNKNOWN');
      return throwError(() => new ApiError(error.status, code, body.detail, body.errors ?? [], body));
    }),
  );
};
