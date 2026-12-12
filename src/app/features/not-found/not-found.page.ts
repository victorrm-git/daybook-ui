import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, MatButtonModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page center">
      <h1>{{ 'notFound.title' | t }}</h1>
      <a mat-stroked-button routerLink="/">{{ 'notFound.back' | t }}</a>
    </div>
  `,
  styles: `
    .center {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--db-space-3);
      padding-top: 15vh;
    }
  `,
})
export class NotFoundPage {}
