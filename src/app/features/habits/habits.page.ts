import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationKey } from '../../core/i18n/translations';
import { Habit, HabitStatus } from '../../shared/models/api.models';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/ui/confirm.dialog';
import { weekdayLabel } from '../../shared/ui/weekday-labels';
import { HabitFormData, HabitFormDialog } from './habit-form.dialog';
import { HabitsApi } from './habits.api';

interface Suggestion {
  key: TranslationKey;
  icon: string;
}

const SUGGESTIONS: Suggestion[] = [
  { key: 'habits.suggestion.read', icon: '📚' },
  { key: 'habits.suggestion.exercise', icon: '🏃' },
  { key: 'habits.suggestion.write', icon: '✍️' },
  { key: 'habits.suggestion.meditate', icon: '🧘' },
];

@Component({
  selector: 'app-habits-page',
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatMenuModule,
    MatProgressSpinnerModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './habits.page.html',
  styleUrl: './habits.page.scss',
})
export class HabitsPage implements OnInit {
  private readonly api = inject(HabitsApi);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly i18n = inject(I18nService);

  protected readonly suggestions = SUGGESTIONS;
  protected readonly tab = signal<HabitStatus>('ACTIVE');
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  private readonly habits = signal<Habit[]>([]);

  protected readonly visibleHabits = computed(() => this.habits().filter((habit) => habit.status === this.tab()));

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.failed.set(false);
    try {
      const response = await firstValueFrom(this.api.list('ALL'));
      this.habits.set(response.items);
    } catch {
      this.failed.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected scheduleSummary(habit: Habit): string {
    if (habit.schedule.type !== 'CUSTOM') {
      return this.i18n.translate(`habits.schedule.${habit.schedule.type}`);
    }
    const language = this.i18n.language();
    return habit.schedule.days.map((day) => weekdayLabel(day, language)).join(', ');
  }

  protected openCreate(suggestion?: Suggestion): void {
    this.openForm({
      suggestedName: suggestion ? this.i18n.translate(suggestion.key) : undefined,
      suggestedIcon: suggestion?.icon,
    });
  }

  protected openEdit(habit: Habit): void {
    this.openForm({ habit });
  }

  protected async archive(habit: Habit): Promise<void> {
    const data: ConfirmDialogData = {
      title: this.i18n.translate('habits.archiveConfirm.title', { name: habit.name }),
      message: this.i18n.translate('habits.archiveConfirm.text'),
      confirmLabel: this.i18n.translate('habits.archive'),
    };
    const confirmed = await firstValueFrom(this.dialog.open(ConfirmDialog, { data }).afterClosed());
    if (confirmed) {
      await this.runAction(() => this.api.archive(habit.id), 'habits.archived');
    }
  }

  protected async unarchive(habit: Habit): Promise<void> {
    await this.runAction(() => this.api.unarchive(habit.id), 'habits.unarchived');
  }

  private openForm(data: HabitFormData): void {
    const isEdit = !!data.habit;
    this.dialog
      .open<HabitFormDialog, HabitFormData, Habit>(HabitFormDialog, { data, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((saved) => {
        if (saved) {
          this.replace(saved);
          this.tab.set(saved.status);
          this.notify(isEdit ? 'habits.updated' : 'habits.created');
        }
      });
  }

  private async runAction(action: () => ReturnType<HabitsApi['archive']>, message: TranslationKey): Promise<void> {
    try {
      this.replace(await firstValueFrom(action()));
      this.notify(message);
    } catch (error) {
      const conflict = (error as { code?: string }).code === 'HABIT_NAME_TAKEN';
      this.notify(conflict ? 'habits.error.nameTaken' : 'error.generic');
    }
  }

  private replace(habit: Habit): void {
    this.habits.update((habits) => {
      const others = habits.filter((existing) => existing.id !== habit.id);
      return [...others, habit].sort((a, b) => a.name.localeCompare(b.name));
    });
  }

  private notify(key: TranslationKey): void {
    this.snackBar.open(this.i18n.translate(key), undefined, { duration: 3000 });
  }
}
