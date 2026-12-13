import { Injectable, inject } from '@angular/core';
import { Amplify } from 'aws-amplify';
import {
  confirmSignUp,
  fetchAuthSession,
  resendSignUpCode,
  signIn,
  signOut,
  signUp,
} from 'aws-amplify/auth';
import { RUNTIME_CONFIG } from '../config/runtime-config';
import { AuthError, AuthProvider, Session, SignUpRequest, SignUpResult } from './auth-provider';

/** Amazon Cognito through Amplify Auth (SRP sign-in, email verification code on sign-up). */
@Injectable()
export class CognitoAuthProvider extends AuthProvider {
  constructor() {
    super();
    const config = inject(RUNTIME_CONFIG);
    if (!config.cognito) {
      throw new Error('Cognito configuration is missing.');
    }
    Amplify.configure({
      Auth: {
        Cognito: {
          userPoolId: config.cognito.userPoolId,
          userPoolClientId: config.cognito.userPoolClientId,
        },
      },
    });
  }

  async signUp(request: SignUpRequest): Promise<SignUpResult> {
    try {
      const result = await signUp({
        username: request.email,
        password: request.password,
        options: {
          userAttributes: {
            email: request.email,
            given_name: request.givenName,
            family_name: request.familyName,
            preferred_username: request.alias,
          },
        },
      });
      return { nextStep: result.nextStep.signUpStep === 'CONFIRM_SIGN_UP' ? 'CONFIRM_SIGN_UP' : 'DONE' };
    } catch (error) {
      throw toAuthError(error);
    }
  }

  async confirmSignUp(email: string, code: string): Promise<void> {
    try {
      await confirmSignUp({ username: email, confirmationCode: code });
    } catch (error) {
      throw toAuthError(error);
    }
  }

  override async resendSignUpCode(email: string): Promise<void> {
    try {
      await resendSignUpCode({ username: email });
    } catch (error) {
      throw toAuthError(error);
    }
  }

  async signIn(email: string, password: string): Promise<Session> {
    try {
      // Drop any previous session (signIn fails if a user is already signed in).
      await signOut().catch(() => undefined);
      const result = await signIn({ username: email, password });
      if (result.nextStep.signInStep === 'CONFIRM_SIGN_UP') {
        throw new AuthError('USER_NOT_CONFIRMED');
      }
      if (!result.isSignedIn) {
        throw new AuthError('UNKNOWN', result.nextStep.signInStep);
      }
      const session = await this.currentSession();
      if (!session) {
        throw new AuthError('UNKNOWN');
      }
      return session;
    } catch (error) {
      throw toAuthError(error);
    }
  }

  async signOut(): Promise<void> {
    await signOut().catch(() => undefined);
  }

  /** Amplify refreshes the tokens with the refresh token when they are about to expire. */
  async currentSession(): Promise<Session | null> {
    try {
      const { tokens } = await fetchAuthSession();
      if (!tokens?.accessToken) {
        return null;
      }
      const expiresAt = (tokens.accessToken.payload.exp ?? 0) * 1000;
      return { accessToken: tokens.accessToken.toString(), expiresAt };
    } catch {
      return null;
    }
  }
}

function toAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) {
    return error;
  }
  const name = (error as { name?: string })?.name ?? '';
  const message = (error as { message?: string })?.message ?? '';
  // Thrown by the access-allowlist / pre token generation Lambdas (closed list of users).
  if (message.includes('EMAIL_NOT_ALLOWED')) {
    return new AuthError('NOT_ALLOWED');
  }
  switch (name) {
    case 'UsernameExistsException':
      return new AuthError('EMAIL_TAKEN');
    case 'NotAuthorizedException':
    case 'UserNotFoundException':
      return new AuthError('INVALID_CREDENTIALS');
    case 'UserNotConfirmedException':
      return new AuthError('USER_NOT_CONFIRMED');
    case 'CodeMismatchException':
    case 'ExpiredCodeException':
      return new AuthError('INVALID_CODE');
    default:
      return new AuthError('UNKNOWN', name);
  }
}
