import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationKey } from '../../core/i18n/translations';
import { ProfileStore } from '../../core/profile/profile.store';
import { isoToDate } from '../../shared/date-utils';
import { Goal, GoalStatus, Horizon } from '../../shared/models/api.models';
import { GoalFormData, GoalFormDialog } from './goal-form.dialog';
import { GoalsApi } from './goals.api';
import { HorizonsDialog } from './horizons.dialog';

@Component({
  selector: 'app-goals-page',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatTabsModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './goals.page.html',
  styleUrl: './goals.page.scss',
})
export class GoalsPage implements OnInit {
  private readonly api = inject(GoalsApi);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly profileStore = inject(ProfileStore);
  protected readonly i18n = inject(I18nService);
  protected readonly isoToDate = isoToDate;

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly horizons = signal<Horizon[]>([]);
  private readonly goals = signal<Goal[]>([]);
  protected readonly selectedIndex = signal(0);
  protected readonly status = signal<GoalStatus>('ACTIVE');
  protected readonly statuses: GoalStatus[] = ['ACTIVE', 'COMPLETED', 'ABANDONED'];

  protected readonly selectedHorizon = computed(() => this.horizons()[this.selectedIndex()] ?? null);
  protected readonly visibleGoals = computed(() => {
    const horizon = this.selectedHorizon();
    return this.goals().filter((goal) => goal.horizonId === horizon?.id && goal.status === this.status());
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.failed.set(false);
    try {
      if (!this.profileStore.profile()) {
        await this.profileStore.load();
      }
      const [horizons, goals] = await Promise.all([
        firstValueFrom(this.api.horizons()),
        firstValueFrom(this.api.goals()),
      ]);
      this.horizons.set(horizons.items);
      this.goals.set(goals.items);
      if (this.selectedIndex() >= horizons.items.length) {
        this.selectedIndex.set(0);
      }
    } catch {
      this.failed.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected statusKey(status: GoalStatus): TranslationKey {
    return `goals.status.${status}`;
  }

  protected reviewEveryKey(horizon: Horizon): TranslationKey {
    return `horizons.reviewEvery.${horizon.reviewEvery.unit}`;
  }

  protected activeCount(horizon: Horizon): number {
    return this.goals().filter((goal) => goal.horizonId === horizon.id && goal.status === 'ACTIVE').length;
  }

  protected openCreate(): void {
    const data: GoalFormData = {
      horizons: this.horizons(),
      horizonId: this.selectedHorizon()?.id,
      today: this.profileStore.today() ?? new Date().toISOString().slice(0, 10),
    };
    this.dialog
      .open<GoalFormDialog, GoalFormData, Goal>(GoalFormDialog, { data })
      .afterClosed()
      .subscribe((goal) => {
        if (goal) {
          this.goals.update((goals) => [...goals, goal]);
          this.status.set('ACTIVE');
          this.selectedIndex.set(Math.max(0, this.horizons().findIndex((h) => h.id === goal.horizonId)));
          this.snackBar.open(this.i18n.translate('goals.created'), undefined, { duration: 3000 });
        }
      });
  }

  protected openHorizons(): void {
    this.dialog
      .open(HorizonsDialog, { width: '760px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe(() => void this.load());
  }
}
