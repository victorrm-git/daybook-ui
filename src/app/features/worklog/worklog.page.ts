import { DatePipe, NgTemplateOutlet, formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../core/http/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ProfileStore } from '../../core/profile/profile.store';
import { addDays, isoToDate } from '../../shared/date-utils';
import { WorklogEntry } from '../../shared/models/api.models';
import { DaysApi } from '../home/days.api';
import { WorklogApi } from './worklog.api';
import { worklogToMarkdown } from './worklog-markdown';

type Range = 'week' | 'month' | 'quarter' | 'custom';

const RANGE_DAYS: Record<Exclude<Range, 'custom'>, number> = { week: 7, month: 30, quarter: 90 };

interface Draft {
  done: string;
  learned: string;
}

@Component({
  selector: 'app-worklog-page',
  imports: [
    DatePipe,
    NgTemplateOutlet,
    FormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './worklog.page.html',
  styleUrl: './worklog.page.scss',
})
export class WorklogPage implements OnInit {
  private readonly api = inject(WorklogApi);
  private readonly daysApi = inject(DaysApi);
  private readonly profileStore = inject(ProfileStore);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly i18n = inject(I18nService);
  protected readonly isoToDate = isoToDate;
  protected readonly ranges: Range[] = ['week', 'month', 'quarter', 'custom'];

  protected readonly today = signal<string>('');
  protected readonly range = signal<Range>('week');
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly search = signal('');
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly rangeError = signal(false);
  protected readonly entries = signal<WorklogEntry[]>([]);
  protected readonly todayEditable = signal(false);
  /** Entry being edited (date) and its draft. */
  protected readonly editing = signal<string | null>(null);
  protected draft: Draft = { done: '', learned: '' };
  protected readonly saving = signal(false);

  protected readonly todayEntry = computed(() => this.entries().find((entry) => entry.date === this.today()) ?? null);
  protected readonly pastEntries = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.entries()
      .filter((entry) => entry.date !== this.today())
      .filter((entry) => !term || `${entry.done}\n${entry.learned}`.toLowerCase().includes(term));
  });

  async ngOnInit(): Promise<void> {
    const profile = this.profileStore.profile() ?? (await this.profileStore.load());
    this.today.set(profile.today);
    this.applyRange('week');
  }

  protected rangeKey(range: Range): 'worklog.range.week' | 'worklog.range.month' | 'worklog.range.quarter' | 'worklog.range.custom' {
    return `worklog.range.${range}`;
  }

  protected applyRange(range: Range): void {
    this.range.set(range);
    if (range !== 'custom') {
      this.to.set(this.today());
      this.from.set(addDays(this.today(), -(RANGE_DAYS[range] - 1)));
      void this.load();
    }
  }

  protected applyCustom(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    const from = this.from();
    const to = this.to();
    const tooLong = addDays(from, 366) < to;
    this.rangeError.set(!from || !to || from > to || tooLong);
    if (this.rangeError()) {
      return;
    }
    this.loading.set(true);
    this.failed.set(false);
    try {
      const [list, today] = await Promise.all([
        firstValueFrom(this.api.list(from, to)),
        firstValueFrom(this.daysApi.today()),
      ]);
      this.entries.set(list.items);
      this.todayEditable.set(today.editable);
    } catch {
      this.failed.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected startEdit(entry: WorklogEntry | null, date: string): void {
    this.draft = { done: entry?.done ?? '', learned: entry?.learned ?? '' };
    this.editing.set(date);
  }

  protected cancelEdit(): void {
    this.editing.set(null);
  }

  protected async save(date: string): Promise<void> {
    this.saving.set(true);
    try {
      const day = await firstValueFrom(this.daysApi.saveWorklog(date, this.draft.done, this.draft.learned));
      const saved: WorklogEntry = {
        date,
        done: day.worklog?.done ?? '',
        learned: day.worklog?.learned ?? '',
        editable: day.editable,
      };
      this.entries.update((entries) => {
        const others = entries.filter((entry) => entry.date !== date);
        const hasContent = saved.done.trim() || saved.learned.trim();
        return (hasContent ? [...others, saved] : others).sort((a, b) => b.date.localeCompare(a.date));
      });
      this.editing.set(null);
      this.snackBar.open(this.i18n.translate('worklog.saved'), undefined, { duration: 3000 });
    } catch (error) {
      const locked = error instanceof ApiError && error.code === 'DAY_LOCKED';
      this.snackBar.open(this.i18n.translate(locked ? 'error.dayLocked' : 'error.generic'), undefined, {
        duration: 4000,
      });
    } finally {
      this.saving.set(false);
    }
  }

  protected exportMarkdown(): void {
    const language = this.i18n.language();
    const markdown = worklogToMarkdown(this.entries(), this.from(), this.to(), {
      title: this.i18n.translate('worklog.title'),
      done: this.i18n.translate('home.worklog.done'),
      learned: this.i18n.translate('home.worklog.learned'),
      formatDate: (date) => formatDate(isoToDate(date), 'fullDate', language),
    });
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `done-and-learned-${this.from()}-${this.to()}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }
}
