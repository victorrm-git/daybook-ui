import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormArray, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

export const MAX_TASKS = 3;

export type TaskTitlesArray = FormArray<FormControl<string>>;

/** Builds the form array for 1 to 3 task titles; the first one is required. */
export function taskTitlesArray(titles: string[] = []): TaskTitlesArray {
  const initial = titles.length > 0 ? titles.slice(0, MAX_TASKS) : [''];
  return new FormArray(
    initial.map(
      (title, index) =>
        new FormControl(title, {
          nonNullable: true,
          validators: index === 0 ? [Validators.required, Validators.maxLength(120)] : [Validators.maxLength(120)],
        }),
    ),
  );
}

export function taskTitles(array: TaskTitlesArray): string[] {
  return array.getRawValue().map((title) => title.trim()).filter((title) => title.length > 0);
}

/** Editable list of up to three task titles, in priority order. */
@Component({
  selector: 'app-task-fields',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (control of titles().controls; track control; let index = $index) {
      <div class="row">
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="grow">
          <mat-label>{{ 'tasks.label' | t: { n: index + 1 } }}</mat-label>
          <input matInput [formControl]="control" maxlength="120" />
          @if (index === 0 && control.touched && control.hasError('required')) {
            <mat-error>{{ 'tasks.firstRequired' | t }}</mat-error>
          }
        </mat-form-field>
        @if (index > 0) {
          <button mat-icon-button type="button" (click)="remove(index)" [attr.aria-label]="'tasks.remove' | t">
            <mat-icon fontSet="material-symbols-outlined">close</mat-icon>
          </button>
        }
      </div>
    }
    @if (titles().length < max) {
      <button mat-button type="button" (click)="add()">
        <mat-icon fontSet="material-symbols-outlined">add</mat-icon>
        {{ 'tasks.add' | t }}
      </button>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--db-space-1);
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--db-space-1);
    }
    .grow {
      flex: 1;
    }
    button[mat-button] {
      align-self: flex-start;
    }
  `,
})
export class TaskFields {
  readonly titles = input.required<TaskTitlesArray>();
  protected readonly max = MAX_TASKS;

  protected add(): void {
    if (this.titles().length < MAX_TASKS) {
      this.titles().push(new FormControl('', { nonNullable: true, validators: [Validators.maxLength(120)] }));
    }
  }

  protected remove(index: number): void {
    this.titles().removeAt(index);
  }
}
