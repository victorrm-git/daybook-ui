import { Environment } from './environment.model';

export const environment: Environment = {
  production: true,
  apiUrl: '/api/v1',
  // Switch to 'cognito' once the Cognito provider is implemented.
  authMode: 'local',
};
