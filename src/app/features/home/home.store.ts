import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom, forkJoin } from 'rxjs';
import { ApiError } from '../../core/http/api-error';
import { ProfileStore } from '../../core/profile/profile.store';
import { DayView, PendingDay } from '../../shared/models/api.models';
import { DaysApi } from './days.api';

type LoadState = 'loading' | 'ready' | 'error';

/** State of the Home page. Provided at component level. */
@Injectable()
export class HomeStore {
  private readonly api = inject(DaysApi);
  private readonly profileStore = inject(ProfileStore);

  private readonly stateSignal = signal<LoadState>('loading');
  private readonly daySignal = signal<DayView | null>(null);
  private readonly pendingSignal = signal<PendingDay[]>([]);
  private readonly errorSignal = signal<ApiError | null>(null);

  readonly state = this.stateSignal.asReadonly();
  readonly day = this.daySignal.asReadonly();
  readonly pending = this.pendingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly profile = this.profileStore.profile;

  readonly isNewUser = computed(() => {
    const day = this.daySignal();
    return day !== null && day.habits.length === 0 && day.tasks.length === 0;
  });

  readonly previousDayNotClosed = computed(
    () => this.daySignal()?.warnings.includes('PREVIOUS_DAY_NOT_CLOSED') ?? false,
  );

  async load(): Promise<void> {
    this.stateSignal.set('loading');
    this.errorSignal.set(null);
    try {
      if (!this.profileStore.profile()) {
        await this.profileStore.load();
      }
      const { day, pending } = await firstValueFrom(
        forkJoin({ day: this.api.today(), pending: this.api.pending() }),
      );
      this.daySignal.set(day);
      this.pendingSignal.set(pending.items);
      this.stateSignal.set('ready');
    } catch (error) {
      this.errorSignal.set(error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN'));
      this.stateSignal.set('error');
    }
  }
}
