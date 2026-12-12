import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatStepper, MatStepperModule } from '@angular/material/stepper';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../core/http/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationKey } from '../../core/i18n/translations';
import { ProfileStore } from '../../core/profile/profile.store';
import { addDays, isoToDate } from '../../shared/date-utils';
import { DayView, HabitEntry } from '../../shared/models/api.models';
import { TaskFields, taskTitles, taskTitlesArray } from '../../shared/ui/task-fields';
import { DaysApi } from '../home/days.api';

type Mode = 'close' | 'correct' | 'readonly';
type Step = 'habits' | 'worklog' | 'tasks' | 'summary';
type Result = 'closed' | 'corrected' | null;

/**
 * Nightly wizard: habits → done & learned → tomorrow's tasks → summary.
 * Each step is saved when moving forward, so nothing is lost if the tab is closed.
 * The same page completes past days inside the correction window.
 */
@Component({
  selector: 'app-closing-page',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatStepperModule,
    TaskFields,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './closing.page.html',
  styleUrl: './closing.page.scss',
})
export class ClosingPage implements OnInit {
  private readonly api = inject(DaysApi);
  private readonly profileStore = inject(ProfileStore);
  protected readonly i18n = inject(I18nService);

  /** Day to close or correct (route `days/:date/close`); today when absent (route `close`). */
  readonly date = input<string>();

  private readonly stepper = viewChild(MatStepper);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly loadFailed = signal(false);
  protected readonly day = signal<DayView | null>(null);
  protected readonly habitMarks = signal<Record<string, boolean | null>>({});
  protected readonly stepError = signal<TranslationKey | null>(null);
  protected readonly notice = signal<TranslationKey | null>(null);
  protected readonly result = signal<Result>(null);
  protected readonly tasksWarnings = signal<string[]>([]);
  protected readonly isoToDate = isoToDate;

  protected readonly worklogForm = inject(FormBuilder).nonNullable.group({
    done: ['', [Validators.maxLength(5000)]],
    learned: ['', [Validators.maxLength(5000)]],
  });
  protected tasks = taskTitlesArray();

  protected readonly profile = this.profileStore.profile;
  protected readonly mode = computed<Mode>(() => {
    const day = this.day();
    if (!day) {
      return 'readonly';
    }
    if (day.status === 'OPEN') {
      return 'close';
    }
    return day.editable ? 'correct' : 'readonly';
  });
  protected readonly worklogEnabled = computed(() => this.profile()?.settings.worklogEnabled ?? false);
  protected readonly nextDate = computed(() => {
    const day = this.day();
    return day ? addDays(day.date, 1) : null;
  });
  /** The API only accepts tasks for today and tomorrow. */
  protected readonly showTasksStep = computed(() => {
    const next = this.nextDate();
    const today = this.profileStore.today();
    return !!next && !!today && next >= today;
  });
  protected readonly steps = computed<Step[]>(() => {
    const steps: Step[] = ['habits'];
    if (this.worklogEnabled()) steps.push('worklog');
    if (this.showTasksStep()) steps.push('tasks');
    steps.push('summary');
    return steps;
  });
  protected readonly allHabitsMarked = computed(() =>
    Object.values(this.habitMarks()).every((done) => done !== null),
  );
  protected readonly habitsDoneCount = computed(
    () => Object.values(this.habitMarks()).filter((done) => done === true).length,
  );
  protected readonly recommendedTasks = computed(() => this.profile()?.settings.recommendedTasks ?? 3);

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadFailed.set(false);
    try {
      const profile = this.profileStore.profile() ?? (await this.profileStore.load());
      const day = await firstValueFrom(this.api.day(this.date() ?? profile.today));
      this.applyDay(day);
      this.worklogForm.setValue({ done: day.worklog?.done ?? '', learned: day.worklog?.learned ?? '' });
      this.tasks = taskTitlesArray(day.tomorrowTasks.map((task) => task.title));
    } catch {
      this.loadFailed.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected setHabit(habitId: string, done: boolean): void {
    this.habitMarks.update((marks) => ({ ...marks, [habitId]: done }));
    this.stepError.set(null);
  }

  protected markAllDone(): void {
    this.habitMarks.update((marks) => Object.fromEntries(Object.keys(marks).map((id) => [id, true])));
    this.stepError.set(null);
  }

  protected async saveHabitsAndNext(): Promise<void> {
    if (!this.allHabitsMarked()) {
      this.stepError.set('closing.habits.allRequired');
      return;
    }
    const day = this.day()!;
    const changed: HabitEntry[] = day.habits
      .filter((habit) => this.habitMarks()[habit.habitId] !== habit.done)
      .map((habit) => ({ habitId: habit.habitId, done: this.habitMarks()[habit.habitId] as boolean }));
    await this.run(async () => {
      if (changed.length > 0) {
        this.applyDay(await firstValueFrom(this.api.markHabits(day.date, changed)));
      }
    });
  }

  protected async saveWorklogAndNext(): Promise<void> {
    if (this.worklogForm.invalid) {
      return;
    }
    const day = this.day()!;
    const { done, learned } = this.worklogForm.getRawValue();
    const unchanged = done === (day.worklog?.done ?? '') && learned === (day.worklog?.learned ?? '');
    await this.run(async () => {
      if (!unchanged) {
        this.applyDay(await firstValueFrom(this.api.saveWorklog(day.date, done, learned)));
      }
    });
  }

  protected skip(): void {
    this.stepError.set(null);
    this.stepper()?.next();
  }

  protected async saveTasksAndNext(): Promise<void> {
    this.tasks.markAllAsTouched();
    const titles = taskTitles(this.tasks);
    if (this.tasks.invalid || titles.length === 0) {
      return;
    }
    await this.run(async () => {
      const result = await firstValueFrom(this.api.setTasks(this.nextDate()!, titles));
      this.tasksWarnings.set(result.warnings);
      const day = this.day()!;
      this.day.set({ ...day, tomorrowTasks: result.items });
    });
  }

  protected async finish(): Promise<void> {
    const day = this.day()!;
    if (this.mode() === 'correct') {
      this.result.set('corrected');
      return;
    }
    this.saving.set(true);
    this.stepError.set(null);
    try {
      this.applyDay(await firstValueFrom(this.api.close(day.date)));
      this.result.set('closed');
    } catch (error) {
      await this.handleCloseError(error);
    } finally {
      this.saving.set(false);
    }
  }

  protected doneStreaks(): { name: string; count: number }[] {
    return (this.day()?.habits ?? [])
      .filter((habit) => habit.done === true && habit.currentStreak > 1)
      .map((habit) => ({ name: habit.name, count: habit.currentStreak }));
  }

  private async handleCloseError(error: unknown): Promise<void> {
    const code = error instanceof ApiError ? error.code : '';
    if (code === 'CLOSE_INCOMPLETE') {
      const missing = ((error as ApiError).extra['missing'] as string[] | undefined) ?? [];
      this.stepError.set('closing.incomplete');
      const target: Step = missing.includes('HABITS') ? 'habits' : 'tasks';
      const index = this.steps().indexOf(target);
      if (index >= 0 && this.stepper()) {
        this.stepper()!.selectedIndex = index;
      }
      return;
    }
    if (code === 'DAY_NOT_OPEN') {
      this.notice.set('closing.autoClosed');
      this.applyDay(await firstValueFrom(this.api.day(this.day()!.date)));
      this.result.set('corrected');
      return;
    }
    this.stepError.set('error.generic');
  }

  /** Runs a save and moves to the next step if it succeeds. */
  private async run(save: () => Promise<void>): Promise<void> {
    this.saving.set(true);
    this.stepError.set(null);
    try {
      await save();
      this.stepper()?.next();
    } catch (error) {
      const code = error instanceof ApiError ? error.code : '';
      this.stepError.set(code === 'DAY_LOCKED' ? 'error.dayLocked' : 'error.generic');
    } finally {
      this.saving.set(false);
    }
  }

  private applyDay(day: DayView): void {
    this.day.set(day);
    this.habitMarks.set(Object.fromEntries(day.habits.map((habit) => [habit.habitId, habit.done])));
  }
}
