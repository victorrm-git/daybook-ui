import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxChange, MatCheckboxModule } from '@angular/material/checkbox';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectChange, MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, firstValueFrom } from 'rxjs';
import { ApiError } from '../../core/http/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationKey } from '../../core/i18n/translations';
import {
  Project,
  ProjectComment,
  ProjectDetailsRequest,
  ProjectStatus,
  ProjectTask,
} from '../../shared/models/api.models';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/ui/confirm.dialog';
import { PROJECT_STATUSES, doneTasks } from './board';
import { ProjectsApi } from './projects.api';

/**
 * A project opened from the board. Everything is saved as it is edited: title, description and due
 * date when leaving the field (or closing the dialog); tasks, comments and column at once.
 */
@Component({
  selector: 'app-project-dialog',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project.dialog.html',
  styleUrl: './project.dialog.scss',
})
export class ProjectDialog implements OnInit {
  private readonly api = inject(ProjectsApi);
  private readonly dialog = inject(MatDialog);
  private readonly dialogRef = inject(MatDialogRef<ProjectDialog>);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly i18n = inject(I18nService);
  protected readonly statuses = PROJECT_STATUSES;

  protected readonly project = signal(inject<Project>(MAT_DIALOG_DATA));
  protected readonly comments = signal<ProjectComment[]>([]);
  protected readonly commentsLoaded = signal(false);
  protected readonly sending = signal(false);
  private readonly newComment = viewChild.required<ElementRef<HTMLTextAreaElement>>('newComment');
  protected readonly doneTasks = computed(() => doneTasks(this.project()));
  protected readonly progress = computed(() => {
    const total = this.project().tasks.length;
    return total ? (this.doneTasks() / total) * 100 : 0;
  });

  protected readonly form = inject(FormBuilder).nonNullable.group({
    title: this.project().title,
    description: this.project().description ?? '',
    dueDate: this.project().dueDate ?? '',
  });
  private savedDetails = this.details();
  /** Saves run one after another, so an older text can never overwrite a newer one. */
  private pendingSave: Promise<boolean> = Promise.resolve(true);
  private closing = false;

  constructor() {
    this.dialogRef
      .backdropClick()
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        // A stray click outside must not throw away a comment being written.
        if (!this.newComment().nativeElement.value.trim()) {
          void this.close();
        }
      });
    this.dialogRef
      .keydownEvents()
      .pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event.key === 'Escape') {
          void this.close();
        }
      });
  }

  async ngOnInit(): Promise<void> {
    const comments = await this.run(this.api.comments(this.project().id));
    if (comments) {
      this.comments.set(comments.items);
      this.commentsLoaded.set(true);
    }
  }

  protected statusKey(status: ProjectStatus): TranslationKey {
    return `projects.status.${status}`;
  }

  // ---- Details ---------------------------------------------------------------------------------

  protected saveDetails(): Promise<boolean> {
    this.pendingSave = this.pendingSave.then(async () => {
      const details = this.details();
      if (JSON.stringify(details) === JSON.stringify(this.savedDetails)) {
        return true;
      }
      const updated = await this.run(this.api.update(this.project().id, details));
      if (!updated) {
        return false;
      }
      this.savedDetails = details;
      this.show(updated);
      return true;
    });
    return this.pendingSave;
  }

  /** A project always has a title: an empty field goes back to the previous one. */
  protected titleBlur(): void {
    if (!this.form.controls.title.value.trim()) {
      this.form.controls.title.setValue(this.project().title);
    }
    void this.saveDetails();
  }

  protected async move({ value, source }: MatSelectChange<ProjectStatus>): Promise<void> {
    const board = await this.run(this.api.move(this.project().id, value));
    const moved = board?.items.find((project) => project.id === this.project().id);
    if (moved) {
      this.show(moved);
    } else {
      source.value = this.project().status;
    }
  }

  protected async close(): Promise<void> {
    if (this.closing) {
      return;
    }
    this.closing = true;
    const saved = await this.saveDetails();
    if (
      saved ||
      (await this.confirm(
        'projects.unsaved.title',
        'projects.unsaved.text',
        'projects.unsaved.confirm',
      ))
    ) {
      this.dialogRef.close();
    }
    this.closing = false;
  }

  protected async remove(): Promise<void> {
    if (
      (await this.confirm(
        'projects.deleteConfirm.title',
        'projects.deleteConfirm.text',
        'common.delete',
      )) &&
      (await this.run(this.api.delete(this.project().id))) !== undefined
    ) {
      this.snackBar.open(this.i18n.translate('projects.deleted'), undefined, { duration: 3000 });
      this.dialogRef.close();
    }
  }

  // ---- Tasks -----------------------------------------------------------------------------------

  protected async addTask(input: HTMLInputElement): Promise<void> {
    const title = input.value.trim();
    if (!title) {
      return;
    }
    input.value = '';
    if (!(await this.runAndShow(this.api.addTask(this.project().id, title))) && !input.value) {
      input.value = title;
    }
  }

  protected async toggleTask(
    task: ProjectTask,
    { checked, source }: MatCheckboxChange,
  ): Promise<void> {
    if (
      !(await this.runAndShow(this.api.updateTask(this.project().id, task.id, { done: checked })))
    ) {
      source.checked = !checked;
    }
  }

  protected async renameTask(task: ProjectTask, input: HTMLInputElement): Promise<void> {
    const title = input.value.trim();
    if (!title || title === task.title) {
      input.value = task.title;
      return;
    }
    if (!(await this.runAndShow(this.api.updateTask(this.project().id, task.id, { title })))) {
      input.value = task.title;
    }
  }

  protected async deleteTask(task: ProjectTask): Promise<void> {
    await this.runAndShow(this.api.deleteTask(this.project().id, task.id));
  }

  // ---- Comments --------------------------------------------------------------------------------

  protected async addComment(input: HTMLTextAreaElement): Promise<void> {
    const text = input.value.trim();
    if (!text || this.sending()) {
      return;
    }
    this.sending.set(true);
    const comment = await this.run(this.api.addComment(this.project().id, text));
    this.sending.set(false);
    if (comment) {
      this.comments.update((comments) => [comment, ...comments]);
      input.value = '';
    }
  }

  protected async deleteComment(comment: ProjectComment): Promise<void> {
    if (
      (await this.confirm(
        'projects.comments.deleteConfirm.title',
        'projects.comments.deleteConfirm.text',
        'common.delete',
      )) &&
      (await this.run(this.api.deleteComment(this.project().id, comment.id))) !== undefined
    ) {
      this.comments.update((comments) => comments.filter((item) => item.id !== comment.id));
    }
  }

  // ---- Helpers ---------------------------------------------------------------------------------

  private details(): ProjectDetailsRequest {
    const value = this.form.getRawValue();
    return {
      title: value.title.trim() || this.project().title,
      description: value.description.trim() || null,
      dueDate: value.dueDate || null,
    };
  }

  /** Shows a saved project unless a newer answer arrived first. */
  private show(updated: Project): void {
    this.project.update((current) => (updated.version >= current.version ? updated : current));
  }

  private async runAndShow(request: Observable<Project>): Promise<boolean> {
    const updated = await this.run(request);
    if (updated) {
      this.show(updated);
    }
    return !!updated;
  }

  /** Result of the request, or undefined after telling the user that it failed. */
  private async run<T>(request: Observable<T>): Promise<T | undefined> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      const limit = error instanceof ApiError && error.code === 'TASK_LIMIT_EXCEEDED';
      this.snackBar.open(
        this.i18n.translate(limit ? 'projects.tasks.limit' : 'error.generic'),
        undefined,
        {
          duration: 4000,
        },
      );
      return undefined;
    }
  }

  private async confirm(
    title: TranslationKey,
    message: TranslationKey,
    confirm: TranslationKey,
  ): Promise<boolean> {
    const data: ConfirmDialogData = {
      title: this.i18n.translate(title, { name: this.project().title }),
      message: this.i18n.translate(message),
      confirmLabel: this.i18n.translate(confirm),
    };
    return !!(await firstValueFrom(this.dialog.open(ConfirmDialog, { data }).afterClosed()));
  }
}
