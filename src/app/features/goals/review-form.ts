import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSliderModule } from '@angular/material/slider';
import { firstValueFrom } from 'rxjs';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { Goal, Review, ReviewRequest } from '../../shared/models/api.models';
import { GoalsApi } from './goals.api';

/** Form to review one goal: progress (or metric value), rating 1-5 and a note. */
@Component({
  selector: 'app-review-form',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSliderModule, MatButtonModule, MatIconModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      @if (goal().metric; as metric) {
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'review.metricValue' | t: { unit: metric.unit } }}</mat-label>
          <input matInput type="number" min="0" formControlName="metricValue" />
          <span matTextSuffix>/ {{ metric.target }}</span>
        </mat-form-field>
      } @else {
        <label class="label" [attr.for]="'progress-' + goal().id">
          {{ 'review.progress' | t }}: {{ form.controls.progress.value }} %
        </label>
        <mat-slider min="0" max="100" step="5" discrete class="slider">
          <input matSliderThumb formControlName="progress" [id]="'progress-' + goal().id" />
        </mat-slider>
      }
      <span class="label">{{ 'review.rating' | t }}</span>
      <div class="rating" role="radiogroup" [attr.aria-label]="'review.rating' | t">
        @for (value of [1, 2, 3, 4, 5]; track value) {
          <button
            mat-icon-button
            type="button"
            role="radio"
            [attr.aria-checked]="rating() === value"
            [attr.aria-label]="value"
            (click)="rating.set(value)"
          >
            <mat-icon fontSet="material-symbols-outlined" [class.filled]="(rating() ?? 0) >= value">star</mat-icon>
          </button>
        }
      </div>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'review.note' | t }}</mat-label>
        <textarea matInput formControlName="note" rows="2" maxlength="2000"></textarea>
      </mat-form-field>
      @if (failed()) {
        <p class="error" role="alert">{{ 'error.generic' | t }}</p>
      }
      <div class="actions">
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'review.save' | t }}</button>
      </div>
    </form>
  `,
  styles: `
    form {
      display: flex;
      flex-direction: column;
      gap: var(--db-space-1);
    }
    .label {
      font: var(--mat-sys-label-large);
      color: var(--mat-sys-on-surface-variant);
    }
    .slider {
      width: 100%;
    }
    .rating {
      display: flex;
    }
    .filled {
      color: #f9a825;
      font-variation-settings: 'FILL' 1;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
    }
    .error {
      color: var(--mat-sys-error);
    }
  `,
})
export class ReviewForm implements OnInit {
  private readonly api = inject(GoalsApi);
  readonly goal = input.required<Goal>();
  readonly saved = output<Review>();

  protected readonly rating = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly failed = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    progress: [0],
    metricValue: [0],
    note: [''],
  });

  ngOnInit(): void {
    const goal = this.goal();
    this.form.patchValue({ progress: goal.progress, metricValue: goal.metric?.current ?? 0 });
  }

  protected async save(): Promise<void> {
    if (this.saving()) {
      return;
    }
    const value = this.form.getRawValue();
    const request: ReviewRequest = {
      progress: this.goal().metric ? null : Number(value.progress),
      metricValue: this.goal().metric ? Number(value.metricValue) : null,
      rating: this.rating(),
      note: value.note.trim() || null,
    };
    this.saving.set(true);
    this.failed.set(false);
    try {
      this.saved.emit(await firstValueFrom(this.api.review(this.goal().id, request)));
    } catch {
      this.failed.set(true);
    } finally {
      this.saving.set(false);
    }
  }
}
