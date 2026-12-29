import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { I18nService } from '../i18n/i18n.service';
import { TranslatePipe } from '../i18n/translate.pipe';
import { Language, SUPPORTED_LANGUAGES, TranslationKey } from '../i18n/translations';
import { ProfileStore } from '../profile/profile.store';

/** Layout of every private page: top bar with navigation and user menu. */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-toolbar class="toolbar">
      <a class="brand" routerLink="/">
        <mat-icon fontSet="material-symbols-outlined">menu_book</mat-icon>
        <span>{{ 'app.name' | t }}</span>
      </a>
      <nav class="nav">
        <a mat-button routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
          {{ 'nav.home' | t }}
        </a>
        <a mat-button routerLink="/habits" routerLinkActive="active">
          {{ 'nav.habits' | t }}
        </a>
        <a mat-button routerLink="/goals" routerLinkActive="active">
          {{ 'nav.goals' | t }}
        </a>
        <a mat-button routerLink="/projects" routerLinkActive="active">
          {{ 'nav.projects' | t }}
        </a>
        @if (profile.profile()?.settings?.worklogEnabled) {
          <a mat-button routerLink="/worklog" routerLinkActive="active" class="optional">
            {{ 'nav.worklog' | t }}
          </a>
        }
      </nav>
      <span class="spacer"></span>
      <button mat-button [matMenuTriggerFor]="userMenu" class="user-button">
        <mat-icon fontSet="material-symbols-outlined">account_circle</mat-icon>
        <span class="alias">{{ profile.alias() }}</span>
      </button>
      <mat-menu #userMenu="matMenu">
        <a mat-menu-item routerLink="/settings">
          <mat-icon fontSet="material-symbols-outlined">settings</mat-icon>
          <span>{{ 'nav.settings' | t }}</span>
        </a>
        <button mat-menu-item [matMenuTriggerFor]="languageMenu">
          <mat-icon fontSet="material-symbols-outlined">translate</mat-icon>
          <span>{{ 'nav.language' | t }}</span>
        </button>
        <button mat-menu-item (click)="signOut()">
          <mat-icon fontSet="material-symbols-outlined">logout</mat-icon>
          <span>{{ 'nav.logout' | t }}</span>
        </button>
      </mat-menu>
      <mat-menu #languageMenu="matMenu">
        @for (language of languages; track language) {
          <button mat-menu-item (click)="i18n.setLanguage(language)">
            @if (i18n.language() === language) {
              <mat-icon fontSet="material-symbols-outlined">check</mat-icon>
            }
            <span>{{ languageLabel(language) | t }}</span>
          </button>
        }
      </mat-menu>
    </mat-toolbar>
    <main>
      <router-outlet />
    </main>
  `,
  styles: `
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 2;
      gap: var(--db-space-1);
      background: var(--mat-sys-surface);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: var(--db-space-1);
      color: inherit;
      text-decoration: none;
      font: var(--mat-sys-title-medium);
    }
    .nav {
      margin-left: var(--db-space-2);
    }
    .nav .active {
      color: var(--mat-sys-primary);
    }
    .spacer {
      flex: 1;
    }
    @media (max-width: 599px) {
      .alias,
      .optional {
        display: none;
      }
      .brand span {
        display: none;
      }
      .nav {
        display: flex;
        margin-left: 0;
        min-width: 0;
        overflow-x: auto;
        scrollbar-width: none;
      }
      .nav a {
        flex-shrink: 0;
        min-width: 0;
        padding: 0 8px;
      }
      .user-button {
        flex-shrink: 0;
        min-width: 0;
        padding: 0 8px;
      }
    }
  `,
})
export class Shell implements OnInit {
  protected readonly profile = inject(ProfileStore);
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  protected readonly languages = SUPPORTED_LANGUAGES;

  ngOnInit(): void {
    // Pages opened directly (not Home) still need the profile for the alias in the top bar.
    if (!this.profile.profile()) {
      this.profile.load().catch(() => undefined);
    }
  }

  protected languageLabel(language: Language): TranslationKey {
    return `lang.${language}`;
  }

  protected signOut(): void {
    this.profile.clear();
    void this.auth.signOut();
  }
}
