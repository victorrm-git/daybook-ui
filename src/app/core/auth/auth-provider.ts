export interface SignUpRequest {
  email: string;
  password: string;
  givenName: string;
  familyName: string;
  alias: string;
}

/** DONE: account ready to sign in. CONFIRM_SIGN_UP: a verification code was sent (Cognito). */
export type SignUpNextStep = 'DONE' | 'CONFIRM_SIGN_UP';

export interface SignUpResult {
  nextStep: SignUpNextStep;
}

export interface Session {
  accessToken: string;
  expiresAt: number; // epoch millis
}

export class AuthError extends Error {
  constructor(
    readonly code: 'INVALID_CREDENTIALS' | 'EMAIL_TAKEN' | 'INVALID_CODE' | 'USER_NOT_CONFIRMED' | 'NOT_ALLOWED' | 'UNKNOWN',
    message?: string,
  ) {
    super(message ?? code);
  }
}

/**
 * Port for the identity provider. Implementations: LocalAuthProvider (local profile
 * of daybook-service) and, later, a Cognito provider based on Amplify Auth.
 */
export abstract class AuthProvider {
  abstract signUp(request: SignUpRequest): Promise<SignUpResult>;
  abstract confirmSignUp(email: string, code: string): Promise<void>;
  /** Sends the verification code again. No-op for providers without verification. */
  async resendSignUpCode(_email: string): Promise<void> {}
  abstract signIn(email: string, password: string): Promise<Session>;
  abstract signOut(): Promise<void>;
  /** Restores a stored session if it is still valid. */
  abstract currentSession(): Promise<Session | null>;
}
