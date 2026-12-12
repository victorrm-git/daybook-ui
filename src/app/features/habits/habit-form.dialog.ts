import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../core/http/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationKey } from '../../core/i18n/translations';
import { Habit, HabitRequest, ScheduleType, WEEKDAYS, Weekday } from '../../shared/models/api.models';
import { weekdayLabel } from '../../shared/ui/weekday-labels';
import { errorKey } from '../auth/auth-forms';
import { HabitsApi } from './habits.api';

export interface HabitFormData {
  /** Habit to edit; omitted when creating. */
  habit?: Habit;
  /** Pre-filled name when creating from a suggestion. */
  suggestedName?: string;
  suggestedIcon?: string;
}

const ICONS = ['📚', '🏃', '✍️', '🧘', '💧', '🥗', '😴', '💻', '🎸', '🌱'];
const COLORS = ['#1E88E5', '#43A047', '#F4511E', '#8E24AA', '#FDD835', '#00ACC1'];

/** Create or edit a habit. Saves through the API and closes with the saved habit. */
@Component({
  selector: 'app-habit-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatRadioModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './habit-form.dialog.html',
  styleUrl: './habit-form.dialog.scss',
})
export class HabitFormDialog {
  private readonly api = inject(HabitsApi);
  private readonly dialogRef = inject(MatDialogRef<HabitFormDialog, Habit>);
  private readonly i18n = inject(I18nService);
  protected readonly data = inject<HabitFormData>(MAT_DIALOG_DATA);

  protected readonly icons = ICONS;
  protected readonly colors = COLORS;
  protected readonly weekdays = WEEKDAYS;
  protected readonly scheduleTypes: ScheduleType[] = ['DAILY', 'WEEKDAYS', 'CUSTOM'];
  protected readonly isEdit = !!this.data.habit;
  protected readonly errorKey = errorKey;
  protected readonly saving = signal(false);
  protected readonly formError = signal<TranslationKey | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: [this.data.habit?.name ?? this.data.suggestedName ?? '', [Validators.required, Validators.maxLength(60)]],
    icon: [this.data.habit?.icon ?? this.data.suggestedIcon ?? '', [Validators.maxLength(16)]],
    color: [this.data.habit?.color ?? ''],
    scheduleType: [this.data.habit?.schedule.type ?? ('DAILY' as ScheduleType)],
    days: [this.data.habit?.schedule.days ?? ([] as Weekday[])],
  });

  private readonly scheduleType = toSignal(this.form.controls.scheduleType.valueChanges, {
    initialValue: this.form.controls.scheduleType.value,
  });
  private readonly days = toSignal(this.form.controls.days.valueChanges, {
    initialValue: this.form.controls.days.value,
  });
  protected readonly isCustom = computed(() => this.scheduleType() === 'CUSTOM');
  protected readonly daysMissing = computed(() => this.isCustom() && this.days().length === 0);

  protected scheduleLabel(type: ScheduleType): TranslationKey {
    return `habits.schedule.${type}`;
  }

  protected dayLabel(day: Weekday): string {
    return weekdayLabel(day, this.i18n.language(), 'short');
  }

  protected selectIcon(icon: string): void {
    this.form.controls.icon.setValue(icon);
  }

  protected selectColor(color: string): void {
    this.form.controls.color.setValue(color);
  }

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.daysMissing() || this.saving()) {
      return;
    }
    this.saving.set(true);
    this.formError.set(null);
    const value = this.form.getRawValue();
    const request: HabitRequest = {
      name: value.name.trim(),
      icon: value.icon.trim() || null,
      color: value.color || null,
      schedule: { type: value.scheduleType, days: value.scheduleType === 'CUSTOM' ? value.days : [] },
      version: this.data.habit?.version,
    };
    try {
      const saved = await firstValueFrom(
        this.data.habit ? this.api.update(this.data.habit.id, request) : this.api.create(request),
      );
      this.dialogRef.close(saved);
    } catch (error) {
      const code = error instanceof ApiError ? error.code : '';
      this.formError.set(
        code === 'HABIT_NAME_TAKEN'
          ? 'habits.error.nameTaken'
          : code === 'CONCURRENT_MODIFICATION'
            ? 'habits.error.conflict'
            : 'error.generic',
      );
    } finally {
      this.saving.set(false);
    }
  }
}
