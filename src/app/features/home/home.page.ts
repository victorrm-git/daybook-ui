import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationKey } from '../../core/i18n/translations';
import { DayStatus, TasksResult } from '../../shared/models/api.models';
import { TodayTasksData, TodayTasksDialog } from './today-tasks.dialog';
import { HomeStore } from './home.store';

@Component({
  selector: 'app-home-page',
  imports: [
    DatePipe,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
    MatChipsModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    RouterLink,
    TranslatePipe,
  ],
  providers: [HomeStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage implements OnInit {
  protected readonly store = inject(HomeStore);
  protected readonly i18n = inject(I18nService);

  constructor() {
    // Reload when the user comes back to the tab: the logical day may have changed.
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void this.store.load();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('visibilitychange', onVisible));
  }

  ngOnInit(): void {
    void this.store.load();
  }

  private readonly snackBar = inject(MatSnackBar);

  protected async markHabit(habitId: string, done: boolean): Promise<void> {
    const error = await this.store.markHabit(habitId, done);
    if (error) {
      this.snackBar.open(this.i18n.translate(error), undefined, { duration: 4000 });
    }
  }

  private readonly dialog = inject(MatDialog);

  protected async toggleTask(position: number, completed: boolean): Promise<void> {
    const error = await this.store.completeTask(position, completed);
    if (error) {
      this.snackBar.open(this.i18n.translate(error), undefined, { duration: 4000 });
    }
  }

  protected addTodayTasks(date: string): void {
    const recommended = this.store.profile()?.settings.recommendedTasks ?? 3;
    this.dialog
      .open<TodayTasksDialog, TodayTasksData, TasksResult>(TodayTasksDialog, { data: { date, recommended } })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          this.store.setTodayTasks(result);
        }
      });
  }

  protected statusKey(status: DayStatus): TranslationKey {
    return `day.status.${status}`;
  }

  /** Local date (YYYY-MM-DD) as a Date at noon, to avoid time zone shifts when formatting. */
  protected asDate(isoDate: string): Date {
    return new Date(`${isoDate}T12:00:00`);
  }
}
