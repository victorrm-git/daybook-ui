import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { ApiError, FieldError } from './api-error';

const LOCAL_AUTH_PATH = '/local-auth/';

function isApiRequest(url: string): boolean {
  return url.startsWith(environment.apiUrl) && !url.includes(LOCAL_AUTH_PATH);
}

/** Adds the access token to API calls. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const token = inject(AuthService).accessToken();
  if (!token || !isApiRequest(request.url)) {
    return next(request);
  }
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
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
