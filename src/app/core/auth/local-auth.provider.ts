import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthError, AuthProvider, Session, SignUpRequest, SignUpResult } from './auth-provider';

interface TokenResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number; // seconds
}

const STORAGE_KEY = 'daybook.session';

/**
 * Talks to the local-only auth endpoints of daybook-service (profile "local").
 * Never used in production.
 */
@Injectable()
export class LocalAuthProvider extends AuthProvider {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/local-auth`;

  async signUp(request: SignUpRequest): Promise<SignUpResult> {
    try {
      await firstValueFrom(this.http.post(`${this.baseUrl}/sign-up`, request));
      return { nextStep: 'DONE' };
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409) {
        throw new AuthError('EMAIL_TAKEN');
      }
      throw new AuthError('UNKNOWN');
    }
  }

  async confirmSignUp(): Promise<void> {
    // Local accounts are confirmed on sign-up.
  }

  async signIn(email: string, password: string): Promise<Session> {
    try {
      const response = await firstValueFrom(
        this.http.post<TokenResponse>(`${this.baseUrl}/sign-in`, { email, password }),
      );
      const session: Session = {
        accessToken: response.accessToken,
        expiresAt: Date.now() + response.expiresIn * 1000,
      };
      this.store(session);
      return session;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        throw new AuthError('INVALID_CREDENTIALS');
      }
      throw new AuthError('UNKNOWN');
    }
  }

  async signOut(): Promise<void> {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }

  async currentSession(): Promise<Session | null> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const session = JSON.parse(raw) as Session;
      return session.expiresAt > Date.now() ? session : null;
    } catch {
      return null;
    }
  }

  private store(session: Session): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Without storage the session lasts until the page is reloaded.
    }
  }
}
