import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ProfileStore } from './profile.store';

/** Redirects to Home when "Done & learned" is disabled in the settings. */
export const worklogEnabledGuard: CanActivateFn = async () => {
  const profiles = inject(ProfileStore);
  const router = inject(Router);
  try {
    const profile = profiles.profile() ?? (await profiles.load());
    return profile.settings.worklogEnabled ? true : router.createUrlTree(['/']);
  } catch {
    return router.createUrlTree(['/']);
  }
};
