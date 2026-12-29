import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationKey } from '../../core/i18n/translations';
import { ProfileStore } from '../../core/profile/profile.store';
import { isoToDate } from '../../shared/date-utils';
import { Project, ProjectStatus } from '../../shared/models/api.models';
import { PROJECT_STATUSES, doneTasks, isOverdue, moveProject } from './board';
import { ProjectDialog } from './project.dialog';
import { ProjectsApi } from './projects.api';

/** Board with one column per status; each card is a project. */
@Component({
  selector: 'app-projects-page',
  imports: [
    CdkDrag,
    CdkDropList,
    CdkDropListGroup,
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './projects.page.html',
  styleUrl: './projects.page.scss',
})
export class ProjectsPage implements OnInit {
  private readonly api = inject(ProjectsApi);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly profileStore = inject(ProfileStore);
  private readonly injector = inject(Injector);
  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('title');
  protected readonly i18n = inject(I18nService);
  protected readonly isoToDate = isoToDate;
  protected readonly doneTasks = doneTasks;

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  private readonly projects = signal<Project[]>([]);
  protected readonly columns = computed(() =>
    PROJECT_STATUSES.map((status) => ({
      status,
      projects: this.projects().filter((project) => project.status === status),
    })),
  );

  /** Column whose "add project" field is open. */
  protected readonly addingTo = signal<ProjectStatus | null>(null);
  protected readonly creating = signal(false);
  /** Only the answer to the latest request may replace the board. */
  private latestRequest = 0;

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
      await this.refresh();
    } catch {
      this.failed.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected statusKey(status: ProjectStatus): TranslationKey {
    return `projects.status.${status}`;
  }

  protected overdue(project: Project): boolean {
    return isOverdue(project, this.profileStore.today() ?? new Date().toISOString().slice(0, 10));
  }

  protected startAdding(status: ProjectStatus): void {
    this.addingTo.set(status);
    afterNextRender(() => this.titleInput()?.nativeElement.focus(), { injector: this.injector });
  }

  protected async create(status: ProjectStatus, input: HTMLInputElement): Promise<void> {
    const title = input.value.trim();
    if (!title || this.creating()) {
      return;
    }
    this.creating.set(true);
    try {
      const project = await firstValueFrom(this.api.create(title, status));
      this.latestRequest++;
      this.projects.update((projects) => [...projects, project]);
      input.value = '';
    } catch {
      this.showError();
    } finally {
      this.creating.set(false);
    }
  }

  protected async drop(event: CdkDragDrop<ProjectStatus, ProjectStatus, Project>): Promise<void> {
    const project = event.item.data;
    const status = event.container.data;
    const index = event.currentIndex;
    if (event.previousContainer === event.container && event.previousIndex === index) {
      return;
    }
    this.projects.update((projects) => moveProject(projects, project.id, status, index));
    const request = ++this.latestRequest;
    try {
      const board = await firstValueFrom(this.api.move(project.id, status, index));
      if (request === this.latestRequest) {
        this.projects.set(board.items);
      }
    } catch {
      this.showError();
      await this.refresh().catch(() => undefined);
    }
  }

  protected open(project: Project): void {
    this.dialog
      .open<ProjectDialog, Project>(ProjectDialog, {
        data: project,
        width: '720px',
        maxWidth: '95vw',
        autoFocus: 'dialog',
        // The dialog closes itself, once pending changes are saved.
        disableClose: true,
      })
      .afterClosed()
      .subscribe(() => void this.refresh().catch(() => this.showError()));
  }

  private async refresh(): Promise<void> {
    const request = ++this.latestRequest;
    const board = await firstValueFrom(this.api.projects());
    if (request === this.latestRequest) {
      this.projects.set(board.items);
    }
  }

  private showError(): void {
    this.snackBar.open(this.i18n.translate('error.generic'), undefined, { duration: 4000 });
  }
}
