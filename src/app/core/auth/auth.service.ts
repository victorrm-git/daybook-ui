import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthProvider, Session, SignUpRequest, SignUpResult } from './auth-provider';

/** Facade used by the rest of the app. Holds the session as a signal. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly provider = inject(AuthProvider);
  private readonly router = inject(Router);

  private readonly session = signal<Session | null>(null);
  private restored = false;

  readonly isAuthenticated = computed(() => {
    const current = this.session();
    return current !== null && current.expiresAt > Date.now();
  });

  /** Called once by the guards before the first navigation. */
  async restore(): Promise<void> {
    if (!this.restored) {
      this.session.set(await this.provider.currentSession());
      this.restored = true;
    }
  }

  accessToken(): string | null {
    const current = this.session();
    return current && current.expiresAt > Date.now() ? current.accessToken : null;
  }

  signUp(request: SignUpRequest): Promise<SignUpResult> {
    return this.provider.signUp(request);
  }

  confirmSignUp(email: string, code: string): Promise<void> {
    return this.provider.confirmSignUp(email, code);
  }

  async signIn(email: string, password: string): Promise<void> {
    this.session.set(await this.provider.signIn(email, password));
    this.restored = true;
  }

  async signOut(): Promise<void> {
    await this.provider.signOut();
    this.session.set(null);
    await this.router.navigate(['/login']);
  }
}
