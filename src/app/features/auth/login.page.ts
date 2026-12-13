import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { AuthError } from '../../core/auth/auth-provider';
import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationKey } from '../../core/i18n/translations';
import { errorKey } from './auth-forms';

@Component({
  selector: 'app-login-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth-layout.scss',
  template: `
    <section class="auth-card">
      <div class="brand">
        <mat-icon fontSet="material-symbols-outlined">menu_book</mat-icon>
        <span>{{ 'app.name' | t }}</span>
      </div>
      <h1>{{ 'auth.login.title' | t }}</h1>
      <p class="subtitle muted">{{ 'auth.login.subtitle' | t }}</p>

      @if (confirmed() === 'true') {
        <p class="info" role="status">{{ 'auth.login.confirmed' | t }}</p>
      }
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'auth.email' | t }}</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="email" />
          @if (errorKey(form.controls.email); as key) {
            <mat-error>{{ key | t }}</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>{{ 'auth.password' | t }}</mat-label>
          <input
            matInput
            [type]="showPassword() ? 'text' : 'password'"
            formControlName="password"
            autocomplete="current-password"
          />
          <button
            mat-icon-button
            matSuffix
            type="button"
            (click)="showPassword.set(!showPassword())"
            [attr.aria-label]="(showPassword() ? 'auth.hidePassword' : 'auth.showPassword') | t"
          >
            <mat-icon fontSet="material-symbols-outlined">{{
              showPassword() ? 'visibility_off' : 'visibility'
            }}</mat-icon>
          </button>
          @if (errorKey(form.controls.password); as key) {
            <mat-error>{{ key | t }}</mat-error>
          }
        </mat-form-field>

        @if (formError(); as key) {
          <p class="form-error" role="alert">{{ key | t }}</p>
        }

        <button mat-flat-button class="submit" type="submit" [disabled]="submitting()">
          @if (submitting()) {
            <mat-spinner diameter="20" />
          } @else {
            {{ 'auth.login.submit' | t }}
          }
        </button>
      </form>

      <p class="switch muted">
        {{ 'auth.login.noAccount' | t }}
        <a routerLink="/register">{{ 'auth.login.createAccount' | t }}</a>
      </p>
    </section>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Bound from the query string by withComponentInputBinding(). */
  readonly returnUrl = input<string>();
  /** Set to "true" after confirming a pending account (query string). */
  readonly confirmed = input<string>();

  protected readonly errorKey = errorKey;
  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly formError = signal<TranslationKey | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.formError.set(null);
    const { email, password } = this.form.getRawValue();
    try {
      await this.auth.signIn(email, password);
      await this.router.navigateByUrl(this.safeReturnUrl());
    } catch (error) {
      if (error instanceof AuthError && error.code === 'USER_NOT_CONFIRMED') {
        // The account exists but the email code was never entered: go to the confirmation step.
        await this.router.navigate(['/register'], { queryParams: { confirmEmail: email } });
        return;
      }
      const code = error instanceof AuthError ? error.code : 'UNKNOWN';
      this.formError.set(
        code === 'INVALID_CREDENTIALS'
          ? 'auth.login.invalidCredentials'
          : code === 'NOT_ALLOWED'
            ? 'auth.notAllowed'
            : 'error.generic',
      );
    } finally {
      this.submitting.set(false);
    }
  }

  /** Only allow internal paths to avoid open redirects. */
  private safeReturnUrl(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/') && !url.startsWith('//') ? url : '/';
  }
}
