import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TasksResult } from '../../shared/models/api.models';
import { TaskFields, taskTitles, taskTitlesArray } from '../../shared/ui/task-fields';
import { DaysApi } from './days.api';

export interface TodayTasksData {
  date: string;
  recommended: number;
}

/** Adds today's tasks from Home when they were not planned the night before. */
@Component({
  selector: 'app-today-tasks-dialog',
  imports: [MatDialogModule, MatButtonModule, TaskFields, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ 'tasks.addTodayTitle' | t }}</h2>
    <mat-dialog-content>
      <app-task-fields [titles]="tasks" />
      @if (tasks.length < data.recommended) {
        <p class="warning">
          {{ 'tasks.belowRecommended' | t: { recommended: data.recommended, count: tasks.length } }}
        </p>
      }
      @if (failed()) {
        <p class="error" role="alert">{{ 'tasks.saveError' | t }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>{{ 'common.cancel' | t }}</button>
      <button mat-flat-button [disabled]="saving()" (click)="save()">{{ 'common.save' | t }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content {
      min-width: min(420px, 80vw);
      padding-top: 8px;
    }
    .warning {
      color: var(--db-warning);
      font: var(--mat-sys-body-small);
    }
    .error {
      color: var(--mat-sys-error);
    }
  `,
})
export class TodayTasksDialog {
  private readonly api = inject(DaysApi);
  private readonly dialogRef = inject(MatDialogRef<TodayTasksDialog, TasksResult>);
  protected readonly data = inject<TodayTasksData>(MAT_DIALOG_DATA);
  protected readonly tasks = taskTitlesArray();
  protected readonly saving = signal(false);
  protected readonly failed = signal(false);

  protected async save(): Promise<void> {
    this.tasks.markAllAsTouched();
    const titles = taskTitles(this.tasks);
    if (this.tasks.invalid || titles.length === 0) {
      return;
    }
    this.saving.set(true);
    this.failed.set(false);
    try {
      this.dialogRef.close(await firstValueFrom(this.api.setTasks(this.data.date, titles)));
    } catch {
      this.failed.set(true);
    } finally {
      this.saving.set(false);
    }
  }
}
