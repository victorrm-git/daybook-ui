export type AuthMode = 'local' | 'cognito';

export interface Environment {
  production: boolean;
  apiUrl: string;
  authMode: AuthMode;
}
