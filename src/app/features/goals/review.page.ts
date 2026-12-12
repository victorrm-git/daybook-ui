import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { isoToDate } from '../../shared/date-utils';
import { Goal, PendingReview } from '../../shared/models/api.models';
import { GoalsApi } from './goals.api';
import { ReviewForm } from './review-form';

/** Reviews every pending goal of a horizon, one card per goal. */
@Component({
  selector: 'app-review-page',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, ReviewForm, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page narrow">
      <a mat-button routerLink="/goals" class="back">
        <mat-icon fontSet="material-symbols-outlined">arrow_back</mat-icon>
        {{ 'goals.detail.back' | t }}
      </a>
      @if (loading()) {
        <div class="center"><mat-spinner diameter="36" /></div>
      } @else if (pending(); as pending) {
        <h1>{{ 'review.title' | t: { name: pending.horizonName } }}</h1>
        <p class="muted">
          {{ 'review.subtitle' | t: { date: (isoToDate(pending.dueOn) | date: 'longDate' : undefined : i18n.language()) ?? '' } }}
        </p>
        @for (goal of goals(); track goal.id) {
          <section class="card" [class.done]="reviewed().has(goal.id)">
            <div class="card-head">
              <a [routerLink]="['/goals', goal.id]" class="title">{{ goal.title }}</a>
              @if (reviewed().has(goal.id)) {
                <mat-icon fontSet="material-symbols-outlined" class="check">check_circle</mat-icon>
              } @else {
                <span class="muted">{{ goal.progress }} %</span>
              }
            </div>
            @if (!reviewed().has(goal.id)) {
              <app-review-form [goal]="goal" (saved)="markReviewed(goal.id)" />
            }
          </section>
        }
        @if (allDone()) {
          <p class="all-done">
            <mat-icon fontSet="material-symbols-outlined">task_alt</mat-icon>
            {{ 'review.allDone' | t }}
          </p>
          <a mat-flat-button routerLink="/">{{ 'closing.backHome' | t }}</a>
        }
      } @else {
        <p class="muted">{{ 'review.nothingPending' | t }}</p>
        <a mat-stroked-button routerLink="/goals">{{ 'goals.detail.back' | t }}</a>
      }
    </div>
  `,
  styles: `
    .narrow {
      max-width: 720px;
    }
    .back {
      margin-bottom: var(--db-space-2);
    }
    .center {
      display: flex;
      justify-content: center;
      padding: var(--db-space-4) 0;
    }
    h1 {
      font: var(--mat-sys-headline-small);
    }
    .card {
      margin-top: var(--db-space-2);
      padding: var(--db-space-2);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--db-radius);
    }
    .card.done {
      opacity: 0.7;
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--db-space-1);
    }
    .title {
      font: var(--mat-sys-title-medium);
      color: inherit;
    }
    .check {
      color: var(--db-success);
    }
    .all-done {
      display: flex;
      align-items: center;
      gap: var(--db-space-1);
      margin-top: var(--db-space-3);
      color: var(--db-success);
    }
  `,
})
export class ReviewPage implements OnInit {
  private readonly api = inject(GoalsApi);
  protected readonly i18n = inject(I18nService);
  protected readonly isoToDate = isoToDate;

  /** Route parameter `:horizonId`. */
  readonly horizonId = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly pending = signal<PendingReview | null>(null);
  protected readonly goals = signal<Goal[]>([]);
  protected readonly reviewed = signal<Set<string>>(new Set());
  protected readonly allDone = computed(
    () => this.goals().length > 0 && this.goals().every((goal) => this.reviewed().has(goal.id)),
  );

  async ngOnInit(): Promise<void> {
    try {
      const [pending, goals] = await Promise.all([
        firstValueFrom(this.api.pendingReviews()),
        firstValueFrom(this.api.goals('ACTIVE')),
      ]);
      const forHorizon = pending.items.find((item) => item.horizonId === this.horizonId()) ?? null;
      this.pending.set(forHorizon);
      const ids = new Set(forHorizon?.goals.map((goal) => goal.id) ?? []);
      this.goals.set(goals.items.filter((goal) => ids.has(goal.id)));
    } finally {
      this.loading.set(false);
    }
  }

  protected markReviewed(goalId: string): void {
    this.reviewed.update((set) => new Set([...set, goalId]));
  }
}
