import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom, forkJoin } from 'rxjs';
import { ApiError } from '../../core/http/api-error';
import { TranslationKey } from '../../core/i18n/translations';
import { ProfileStore } from '../../core/profile/profile.store';
import { DayView, PendingDay, PendingReview, TasksResult } from '../../shared/models/api.models';
import { GoalsApi } from '../goals/goals.api';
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
  private readonly reviewsSignal = signal<PendingReview[]>([]);
  private readonly goalsApi = inject(GoalsApi);
  readonly pendingReviews = this.reviewsSignal.asReadonly();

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

  /**
   * Marks a habit for the shown day. Optimistic: the UI changes at once and is reverted if the
   * API fails. Returns the translation key of the error, or null on success.
   */
  async markHabit(habitId: string, done: boolean): Promise<TranslationKey | null> {
    const previous = this.daySignal();
    if (!previous || !previous.editable) {
      return 'error.dayLocked';
    }
    this.daySignal.set({
      ...previous,
      habits: previous.habits.map((habit) => (habit.habitId === habitId ? { ...habit, done } : habit)),
    });
    try {
      const updated = await firstValueFrom(this.api.markHabits(previous.date, [{ habitId, done }]));
      this.daySignal.set(updated);
      return null;
    } catch (error) {
      this.daySignal.set(previous);
      return error instanceof ApiError && error.code === 'DAY_LOCKED' ? 'error.dayLocked' : 'home.habits.saveError';
    }
  }

  /** Optimistically toggles a task of the shown day. Returns an error key or null. */
  async completeTask(position: number, completed: boolean): Promise<TranslationKey | null> {
    const previous = this.daySignal();
    if (!previous || !previous.editable) {
      return 'error.dayLocked';
    }
    this.daySignal.set({
      ...previous,
      tasks: previous.tasks.map((task) => (task.position === position ? { ...task, completed } : task)),
    });
    try {
      await firstValueFrom(this.api.completeTask(previous.date, position, completed));
      return null;
    } catch {
      this.daySignal.set(previous);
      return 'tasks.saveError';
    }
  }

  /** Applies tasks saved from the "add today's tasks" dialog. */
  setTodayTasks(result: TasksResult): void {
    const day = this.daySignal();
    if (day) {
      const warnings = Array.from(new Set([...day.warnings, ...result.warnings]));
      this.daySignal.set({ ...day, tasks: result.items, warnings });
    }
  }

  async load(): Promise<void> {
    this.stateSignal.set('loading');
    this.errorSignal.set(null);
    try {
      if (!this.profileStore.profile()) {
        await this.profileStore.load();
      }
      const { day, pending, reviews } = await firstValueFrom(
        forkJoin({ day: this.api.today(), pending: this.api.pending(), reviews: this.goalsApi.pendingReviews() }),
      );
      this.daySignal.set(day);
      this.pendingSignal.set(pending.items);
      this.reviewsSignal.set(reviews.items);
      this.stateSignal.set('ready');
    } catch (error) {
      this.errorSignal.set(error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN'));
      this.stateSignal.set('error');
    }
  }
}
