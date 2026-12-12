import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationKey } from '../../core/i18n/translations';
import { ProfileStore } from '../../core/profile/profile.store';
import { isoToDate } from '../../shared/date-utils';
import { Goal, GoalStatus, Horizon, Review } from '../../shared/models/api.models';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/ui/confirm.dialog';
import { GoalFormData, GoalFormDialog } from './goal-form.dialog';
import { GoalsApi } from './goals.api';
import { ReviewForm } from './review-form';

/** Dialog wrapper to review a single goal from its detail page. */
@Component({
  selector: 'app-review-dialog',
  imports: [MatDialogModule, ReviewForm, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ 'review.dialogTitle' | t: { name: goal.title } }}</h2>
    <mat-dialog-content>
      <app-review-form [goal]="goal" (saved)="dialogRef.close($event)" />
    </mat-dialog-content>
  `,
  styles: `
    mat-dialog-content {
      min-width: min(440px, 80vw);
    }
  `,
})
export class ReviewDialog {
  protected readonly goal = inject<Goal>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject(MatDialogRef<ReviewDialog, Review>);
}

@Component({
  selector: 'app-goal-detail-page',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './goal-detail.page.html',
  styleUrl: './goal-detail.page.scss',
})
export class GoalDetailPage implements OnInit {
  private readonly api = inject(GoalsApi);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly profileStore = inject(ProfileStore);
  protected readonly i18n = inject(I18nService);
  protected readonly isoToDate = isoToDate;

  /** Route parameter `:id`. */
  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly goal = signal<Goal | null>(null);
  protected readonly reviews = signal<Review[]>([]);
  private readonly horizons = signal<Horizon[]>([]);
  protected readonly horizon = computed(() => this.horizons().find((h) => h.id === this.goal()?.horizonId) ?? null);
  protected readonly stars = [1, 2, 3, 4, 5];

  async ngOnInit(): Promise<void> {
    try {
      const [goal, reviews, horizons] = await Promise.all([
        firstValueFrom(this.api.goal(this.id())),
        firstValueFrom(this.api.reviews(this.id())),
        firstValueFrom(this.api.horizons()),
      ]);
      this.goal.set(goal);
      this.reviews.set(reviews.items);
      this.horizons.set(horizons.items);
    } catch {
      this.notFound.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected statusKey(status: GoalStatus): TranslationKey {
    return `goals.status.${status}`;
  }

  protected openReview(goal: Goal): void {
    this.dialog
      .open<ReviewDialog, Goal, Review>(ReviewDialog, { data: goal })
      .afterClosed()
      .subscribe(async (review) => {
        if (review) {
          this.snackBar.open(this.i18n.translate('review.saved'), undefined, { duration: 3000 });
          this.goal.set(await firstValueFrom(this.api.goal(goal.id)));
          this.reviews.update((reviews) => [review, ...reviews.filter((r) => r.date !== review.date)]);
        }
      });
  }

  protected edit(goal: Goal): void {
    const data: GoalFormData = {
      horizons: this.horizons(),
      goal,
      today: this.profileStore.today() ?? new Date().toISOString().slice(0, 10),
    };
    this.dialog
      .open<GoalFormDialog, GoalFormData, Goal>(GoalFormDialog, { data })
      .afterClosed()
      .subscribe((updated) => {
        if (updated) {
          this.goal.set(updated);
          this.snackBar.open(this.i18n.translate('goals.updated'), undefined, { duration: 3000 });
        }
      });
  }

  protected async setStatus(goal: Goal, status: GoalStatus): Promise<void> {
    try {
      this.goal.set(await firstValueFrom(this.api.changeStatus(goal.id, status)));
      this.snackBar.open(this.i18n.translate('goals.updated'), undefined, { duration: 3000 });
    } catch {
      this.snackBar.open(this.i18n.translate('error.generic'), undefined, { duration: 4000 });
    }
  }

  protected async remove(goal: Goal): Promise<void> {
    const data: ConfirmDialogData = {
      title: this.i18n.translate('goals.deleteConfirm.title', { name: goal.title }),
      message: this.i18n.translate('goals.deleteConfirm.text'),
      confirmLabel: this.i18n.translate('common.delete'),
    };
    const confirmed = await firstValueFrom(this.dialog.open(ConfirmDialog, { data }).afterClosed());
    if (confirmed) {
      await firstValueFrom(this.api.deleteGoal(goal.id));
      this.snackBar.open(this.i18n.translate('goals.deleted'), undefined, { duration: 3000 });
      await this.router.navigate(['/goals']);
    }
  }
}
