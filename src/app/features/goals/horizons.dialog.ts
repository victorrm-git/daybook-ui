import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../core/http/api-error';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationKey } from '../../core/i18n/translations';
import { Horizon, HorizonRequest, ReviewUnit } from '../../shared/models/api.models';
import { GoalsApi } from './goals.api';

interface EditableHorizon extends HorizonRequest {
  id: string | null;
}

const COLORS = ['#1E88E5', '#43A047', '#8E24AA', '#F4511E', '#FDD835', '#00ACC1'];

/** Create, rename, reorder and delete horizons. Changes are saved row by row. */
@Component({
  selector: 'app-horizons-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ 'horizons.title' | t }}</h2>
    <mat-dialog-content>
      <p class="muted">{{ 'horizons.subtitle' | t }}</p>
      @for (row of rows(); track $index; let index = $index, first = $first, last = $last) {
        <div class="row">
          <span class="dot" [style.background]="row.color ?? 'transparent'"></span>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="name">
            <mat-label>{{ 'horizons.name' | t }}</mat-label>
            <input matInput [(ngModel)]="row.name" maxlength="40" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="amount">
            <mat-label>{{ 'horizons.every' | t }}</mat-label>
            <input matInput type="number" min="1" max="12" [(ngModel)]="row.reviewEvery.amount" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="unit">
            <mat-select [(ngModel)]="row.reviewEvery.unit" [attr.aria-label]="'horizons.every' | t">
              @for (unit of units; track unit) {
                <mat-option [value]="unit">{{ unitLabel(unit) | t }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="color">
            <mat-select [(ngModel)]="row.color" aria-label="Colour">
              @for (color of colors; track color) {
                <mat-option [value]="color"><span class="dot" [style.background]="color"></span></mat-option>
              }
            </mat-select>
          </mat-form-field>
          <div class="buttons">
            <button mat-icon-button (click)="save(row)" [disabled]="busy()" [attr.aria-label]="'common.save' | t">
              <mat-icon fontSet="material-symbols-outlined">save</mat-icon>
            </button>
            @if (row.id) {
              <button mat-icon-button (click)="move(index, -1)" [disabled]="first || busy()" [attr.aria-label]="'horizons.moveUp' | t">
                <mat-icon fontSet="material-symbols-outlined">arrow_upward</mat-icon>
              </button>
              <button mat-icon-button (click)="move(index, 1)" [disabled]="last || busy()" [attr.aria-label]="'horizons.moveDown' | t">
                <mat-icon fontSet="material-symbols-outlined">arrow_downward</mat-icon>
              </button>
            }
            <button mat-icon-button (click)="remove(index, row)" [disabled]="busy()" [attr.aria-label]="'common.delete' | t">
              <mat-icon fontSet="material-symbols-outlined">delete</mat-icon>
            </button>
          </div>
        </div>
      }
      <button mat-button (click)="addRow()">
        <mat-icon fontSet="material-symbols-outlined">add</mat-icon>
        {{ 'horizons.new' | t }}
      </button>
      @if (error(); as key) {
        <p class="error" role="alert">{{ key | t }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button [mat-dialog-close]="true">OK</button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content {
      min-width: 0;
    }
    .row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--db-space-1);
      padding: var(--db-space-1) 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .name {
      flex: 1;
      min-width: 140px;
    }
    .amount {
      width: 80px;
    }
    .unit {
      width: 130px;
    }
    .color {
      width: 80px;
    }
    .dot {
      display: inline-block;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 1px solid var(--mat-sys-outline-variant);
    }
    .buttons {
      display: flex;
    }
    .error {
      color: var(--mat-sys-error);
    }
  `,
})
export class HorizonsDialog implements OnInit {
  private readonly api = inject(GoalsApi);
  protected readonly units: ReviewUnit[] = ['WEEK', 'MONTH'];
  protected readonly colors = COLORS;
  protected readonly rows = signal<EditableHorizon[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<TranslationKey | null>(null);

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  protected unitLabel(unit: ReviewUnit): TranslationKey {
    return `horizons.unit.${unit}`;
  }

  protected addRow(): void {
    this.rows.update((rows) => [
      ...rows,
      { id: null, name: '', reviewEvery: { unit: 'MONTH', amount: 1 }, color: COLORS[rows.length % COLORS.length] },
    ]);
  }

  protected async save(row: EditableHorizon): Promise<void> {
    if (!row.name.trim() || row.reviewEvery.amount < 1 || row.reviewEvery.amount > 12) {
      this.error.set('validation.required');
      return;
    }
    const request: HorizonRequest = {
      name: row.name.trim(),
      reviewEvery: { unit: row.reviewEvery.unit, amount: Number(row.reviewEvery.amount) },
      color: row.color,
    };
    await this.run(() =>
      firstValueFrom(row.id ? this.api.updateHorizon(row.id, request) : this.api.createHorizon(request)),
    );
  }

  protected async move(index: number, delta: number): Promise<void> {
    const ids = this.rows()
      .map((row) => row.id)
      .filter((id): id is string => id !== null);
    const target = index + delta;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    await this.run(() => firstValueFrom(this.api.reorderHorizons(ids)));
  }

  protected async remove(index: number, row: EditableHorizon): Promise<void> {
    if (!row.id) {
      this.rows.update((rows) => rows.filter((_, i) => i !== index));
      return;
    }
    const id = row.id;
    await this.run(() => firstValueFrom(this.api.deleteHorizon(id)));
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
      await this.reload();
    } catch (error) {
      const code = error instanceof ApiError ? error.code : '';
      this.error.set(
        code === 'HORIZON_IN_USE'
          ? 'horizons.error.inUse'
          : code === 'LAST_HORIZON'
            ? 'horizons.error.last'
            : code === 'HORIZON_NAME_TAKEN'
              ? 'horizons.error.nameTaken'
              : 'error.generic',
      );
    } finally {
      this.busy.set(false);
    }
  }

  private async reload(): Promise<void> {
    const response = await firstValueFrom(this.api.horizons());
    this.rows.set(response.items.map((horizon: Horizon) => ({
      id: horizon.id,
      name: horizon.name,
      reviewEvery: { ...horizon.reviewEvery },
      color: horizon.color,
    })));
  }
}
