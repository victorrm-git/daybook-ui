import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../core/http/api-error';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationKey } from '../../core/i18n/translations';
import { Goal, GoalRequest, Horizon } from '../../shared/models/api.models';
import { errorKey } from '../auth/auth-forms';
import { GoalsApi } from './goals.api';

export interface GoalFormData {
  horizons: Horizon[];
  goal?: Goal;
  horizonId?: string;
  today: string;
}

@Component({
  selector: 'app-goal-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatButtonModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ (data.goal ? 'goals.form.editTitle' : 'goals.form.createTitle') | t }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'goals.form.title' | t }}</mat-label>
          <input matInput formControlName="title" maxlength="100" />
          @if (errorKey(form.controls.title); as key) {
            <mat-error>{{ key | t }}</mat-error>
          }
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'goals.form.description' | t }}</mat-label>
          <textarea matInput formControlName="description" rows="3" maxlength="2000"></textarea>
        </mat-form-field>
        <div class="row">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ 'goals.form.horizon' | t }}</mat-label>
            <mat-select formControlName="horizonId">
              @for (horizon of data.horizons; track horizon.id) {
                <mat-option [value]="horizon.id">{{ horizon.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ 'goals.form.targetDate' | t }}</mat-label>
            <input matInput type="date" formControlName="targetDate" [min]="data.today" />
          </mat-form-field>
        </div>
        <mat-checkbox formControlName="useMetric">{{ 'goals.form.useMetric' | t }}</mat-checkbox>
        @if (useMetric()) {
          <div class="row">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ 'goals.form.metricCurrent' | t }}</mat-label>
              <input matInput type="number" min="0" formControlName="metricCurrent" />
            </mat-form-field>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ 'goals.form.metricTarget' | t }}</mat-label>
              <input matInput type="number" min="0" formControlName="metricTarget" />
            </mat-form-field>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ 'goals.form.metricUnit' | t }}</mat-label>
              <input matInput formControlName="metricUnit" maxlength="20" />
            </mat-form-field>
          </div>
        }
        @if (formError(); as key) {
          <p class="error" role="alert">{{ key | t }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | t }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'common.save' | t }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-dialog-content {
      display: flex;
      flex-direction: column;
      gap: var(--db-space-2);
      min-width: min(480px, 80vw);
      padding-top: 8px !important;
    }
    .row {
      display: flex;
      gap: var(--db-space-1);
      flex-wrap: wrap;
    }
    .row > * {
      flex: 1;
      min-width: 120px;
    }
    .error {
      color: var(--mat-sys-error);
      margin: 0;
    }
  `,
})
export class GoalFormDialog {
  private readonly api = inject(GoalsApi);
  private readonly dialogRef = inject(MatDialogRef<GoalFormDialog, Goal>);
  protected readonly data = inject<GoalFormData>(MAT_DIALOG_DATA);
  protected readonly errorKey = errorKey;
  protected readonly saving = signal(false);
  protected readonly formError = signal<TranslationKey | null>(null);

  private readonly goal = this.data.goal;
  protected readonly form = inject(FormBuilder).nonNullable.group({
    title: [this.goal?.title ?? '', [Validators.required, Validators.maxLength(100)]],
    description: [this.goal?.description ?? ''],
    horizonId: [this.goal?.horizonId ?? this.data.horizonId ?? this.data.horizons[0]?.id ?? '', Validators.required],
    targetDate: [this.goal?.targetDate ?? ''],
    useMetric: [!!this.goal?.metric],
    metricUnit: [this.goal?.metric?.unit ?? ''],
    metricTarget: [this.goal?.metric?.target ?? 10],
    metricCurrent: [this.goal?.metric?.current ?? 0],
  });
  protected readonly useMetric = toSignal(this.form.controls.useMetric.valueChanges, {
    initialValue: this.form.controls.useMetric.value,
  });

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    const value = this.form.getRawValue();
    if (this.form.invalid || this.saving()) {
      return;
    }
    if (value.targetDate && value.targetDate < this.data.today && value.targetDate !== this.goal?.targetDate) {
      this.formError.set('goals.form.pastDate');
      return;
    }
    if (value.useMetric && (!value.metricUnit.trim() || Number(value.metricTarget) <= 0)) {
      this.formError.set('validation.required');
      return;
    }
    const request: GoalRequest = {
      title: value.title.trim(),
      description: value.description.trim() || null,
      horizonId: value.horizonId,
      targetDate: value.targetDate || null,
      metric: value.useMetric
        ? { unit: value.metricUnit.trim(), target: Number(value.metricTarget), current: Number(value.metricCurrent) }
        : null,
      version: this.goal?.version,
    };
    this.saving.set(true);
    this.formError.set(null);
    try {
      const saved = await firstValueFrom(
        this.goal ? this.api.updateGoal(this.goal.id, request) : this.api.createGoal(request),
      );
      this.dialogRef.close(saved);
    } catch (error) {
      this.formError.set(error instanceof ApiError && error.code === 'VALIDATION_ERROR' ? 'goals.form.pastDate' : 'error.generic');
    } finally {
      this.saving.set(false);
    }
  }
}
