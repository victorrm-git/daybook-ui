import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UserProfile } from '../../shared/models/api.models';

/** Profile, settings and logical "today" of the signed-in user. */
@Injectable({ providedIn: 'root' })
export class ProfileStore {
  private readonly http = inject(HttpClient);
  private readonly profileSignal = signal<UserProfile | null>(null);

  readonly profile = this.profileSignal.asReadonly();
  readonly alias = computed(() => this.profileSignal()?.alias ?? '');
  readonly today = computed(() => this.profileSignal()?.today ?? null);

  /** GET /me. The first call creates the profile using the browser time zone. */
  async load(): Promise<UserProfile> {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const headers = new HttpHeaders({ 'X-Timezone': timezone });
    const profile = await firstValueFrom(
      this.http.get<UserProfile>(`${environment.apiUrl}/me`, { headers }),
    );
    this.profileSignal.set(profile);
    return profile;
  }

  clear(): void {
    this.profileSignal.set(null);
  }
}
