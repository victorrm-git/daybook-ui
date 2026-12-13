import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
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
import { ALIAS_PATTERN, PASSWORD_PATTERN, errorKey, matchValidator } from './auth-forms';

type Step = 'details' | 'confirm';

@Component({
  selector: 'app-register-page',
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

      @if (step() === 'details') {
        <h1>{{ 'auth.register.title' | t }}</h1>
        <p class="subtitle muted">{{ 'auth.register.subtitle' | t }}</p>

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>{{ 'auth.email' | t }}</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="email" />
            @if (errorKey(form.controls.email); as key) {
              <mat-error>{{ key | t }}</mat-error>
            }
          </mat-form-field>

          <div class="row">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'auth.givenName' | t }}</mat-label>
              <input matInput formControlName="givenName" autocomplete="given-name" />
              @if (errorKey(form.controls.givenName); as key) {
                <mat-error>{{ key | t }}</mat-error>
              }
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>{{ 'auth.familyName' | t }}</mat-label>
              <input matInput formControlName="familyName" autocomplete="family-name" />
              @if (errorKey(form.controls.familyName); as key) {
                <mat-error>{{ key | t }}</mat-error>
              }
            </mat-form-field>
          </div>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'auth.alias' | t }}</mat-label>
            <input matInput formControlName="alias" autocomplete="nickname" />
            @if (errorKey(form.controls.alias, 'validation.alias'); as key) {
              <mat-error>{{ key | t }}</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'auth.password' | t }}</mat-label>
            <input matInput type="password" formControlName="password" autocomplete="new-password" />
            <mat-hint>{{ 'auth.passwordHint' | t }}</mat-hint>
            @if (errorKey(form.controls.password, 'validation.passwordPolicy'); as key) {
              <mat-error>{{ key | t }}</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'auth.repeatPassword' | t }}</mat-label>
            <input
              matInput
              type="password"
              formControlName="repeatPassword"
              autocomplete="new-password"
            />
            @if (errorKey(form.controls.repeatPassword); as key) {
              <mat-error>{{ key | t }}</mat-error>
            }
          </mat-form-field>

          @if (form.hasError('passwordMismatch') && form.controls.repeatPassword.touched) {
            <p class="form-error" role="alert">{{ 'validation.passwordMismatch' | t }}</p>
          }
          @if (formError(); as key) {
            <p class="form-error" role="alert">{{ key | t }}</p>
          }

          <button mat-flat-button class="submit" type="submit" [disabled]="submitting()">
            @if (submitting()) {
              <mat-spinner diameter="20" />
            } @else {
              {{ 'auth.register.submit' | t }}
            }
          </button>
        </form>

        <p class="switch muted">
          {{ 'auth.register.haveAccount' | t }}
          <a routerLink="/login">{{ 'auth.register.signIn' | t }}</a>
        </p>
      } @else {
        <h1>{{ 'auth.register.confirmTitle' | t }}</h1>
        <p class="subtitle muted">
          {{ 'auth.register.confirmSubtitle' | t: { email: form.controls.email.value } }}
        </p>
        <form [formGroup]="confirmForm" (ngSubmit)="confirm()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>{{ 'auth.code' | t }}</mat-label>
            <input matInput formControlName="code" inputmode="numeric" autocomplete="one-time-code" />
            @if (errorKey(confirmForm.controls.code); as key) {
              <mat-error>{{ key | t }}</mat-error>
            }
          </mat-form-field>
          @if (formError(); as key) {
            <p class="form-error" role="alert">{{ key | t }}</p>
          }
          <button mat-flat-button class="submit" type="submit" [disabled]="submitting()">
            {{ 'auth.register.confirmSubmit' | t }}
          </button>
        </form>
        <p class="switch muted">
          @if (resent()) {
            {{ 'auth.register.resent' | t }}
          } @else {
            <button mat-button type="button" (click)="resend()">{{ 'auth.register.resend' | t }}</button>
          }
        </p>
      }
    </section>
  `,
})
export class RegisterPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;

  /** Email of an unconfirmed account coming from the login page (query string). */
  readonly confirmEmail = input<string>();

  protected readonly errorKey = errorKey;
  protected readonly step = signal<Step>('details');
  protected readonly resent = signal(false);
  protected readonly submitting = signal(false);
  protected readonly formError = signal<TranslationKey | null>(null);

  protected readonly form = this.fb.group(
    {
      email: ['', [Validators.required, Validators.email]],
      givenName: ['', [Validators.required, Validators.maxLength(50)]],
      familyName: ['', [Validators.required, Validators.maxLength(80)]],
      alias: ['', [Validators.required, Validators.pattern(ALIAS_PATTERN)]],
      password: ['', [Validators.required, Validators.pattern(PASSWORD_PATTERN)]],
      repeatPassword: ['', [Validators.required]],
    },
    { validators: matchValidator('password', 'repeatPassword') },
  );

  protected readonly confirmForm = this.fb.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  ngOnInit(): void {
    const email = this.confirmEmail();
    if (email) {
      this.form.controls.email.setValue(email);
      this.step.set('confirm');
    }
  }

  protected async resend(): Promise<void> {
    this.formError.set(null);
    try {
      await this.auth.resendSignUpCode(this.form.controls.email.value);
      this.resent.set(true);
    } catch {
      this.formError.set('error.generic');
    }
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.formError.set(null);
    const { repeatPassword: _ignored, ...request } = this.form.getRawValue();
    try {
      const result = await this.auth.signUp(request);
      if (result.nextStep === 'CONFIRM_SIGN_UP') {
        this.step.set('confirm');
      } else {
        await this.signInAndGoHome();
      }
    } catch (error) {
      const code = error instanceof AuthError ? error.code : 'UNKNOWN';
      this.formError.set(
        code === 'EMAIL_TAKEN'
          ? 'auth.register.emailTaken'
          : code === 'NOT_ALLOWED'
            ? 'auth.notAllowed'
            : 'error.generic',
      );
    } finally {
      this.submitting.set(false);
    }
  }

  protected async confirm(): Promise<void> {
    this.confirmForm.markAllAsTouched();
    if (this.confirmForm.invalid || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.formError.set(null);
    try {
      await this.auth.confirmSignUp(this.form.controls.email.value, this.confirmForm.controls.code.value);
      if (this.form.controls.password.value) {
        await this.signInAndGoHome();
      } else {
        // Came from the login page: the password is not known here.
        await this.router.navigate(['/login'], { queryParams: { confirmed: 'true' } });
      }
    } catch (error) {
      const code = error instanceof AuthError ? error.code : 'UNKNOWN';
      this.formError.set(
        code === 'INVALID_CODE'
          ? 'auth.register.invalidCode'
          : code === 'NOT_ALLOWED'
            ? 'auth.notAllowed'
            : 'error.generic',
      );
    } finally {
      this.submitting.set(false);
    }
  }

  private async signInAndGoHome(): Promise<void> {
    const { email, password } = this.form.getRawValue();
    await this.auth.signIn(email, password);
    await this.router.navigateByUrl('/');
  }
}
