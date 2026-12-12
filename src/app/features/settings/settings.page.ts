import { ChangeDetectionStrategy, Component, OnInit, WritableSignal, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiError } from '../../core/http/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { Language, SUPPORTED_LANGUAGES, TranslationKey } from '../../core/i18n/translations';
import { ProfileStore } from '../../core/profile/profile.store';
import { ALIAS_PATTERN, errorKey } from '../auth/auth-forms';
import { HorizonsDialog } from '../goals/horizons.dialog';

function availableTimeZones(): string[] {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
  return intl.supportedValuesOf ? intl.supportedValuesOf('timeZone') : ['UTC'];
}

/** Profile, day and close settings, optional sections, language, horizons and account. */
@Component({
  selector: 'app-settings-page',
  imports: [
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSlideToggleModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss',
})
export class SettingsPage implements OnInit {
  private readonly profiles = inject(ProfileStore);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly i18n = inject(I18nService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly errorKey = errorKey;
  protected readonly languages = SUPPORTED_LANGUAGES;
  protected readonly profile = this.profiles.profile;
  protected readonly loading = signal(true);
  protected readonly savingProfile = signal(false);
  protected readonly savingDay = signal(false);
  private readonly timeZones = availableTimeZones();

  protected readonly profileForm = this.fb.group({
    givenName: ['', [Validators.required, Validators.maxLength(50)]],
    familyName: ['', [Validators.required, Validators.maxLength(80)]],
    alias: ['', [Validators.required, Validators.pattern(ALIAS_PATTERN)]],
  });

  protected readonly dayForm = this.fb.group({
    timezone: ['', Validators.required],
    cutoffTime: ['00:00', Validators.required],
    correctionWindowDays: [1, [Validators.required, Validators.min(0), Validators.max(7)]],
    recommendedTasks: [3],
  });

  private readonly timezoneInput = toSignal(this.dayForm.controls.timezone.valueChanges, { initialValue: '' });
  private readonly cutoffInput = toSignal(this.dayForm.controls.cutoffTime.valueChanges, { initialValue: '00:00' });
  protected readonly cutoffValue = computed(() => this.cutoffInput() || '00:00');
  protected readonly filteredTimeZones = computed(() => {
    const term = this.timezoneInput().toLowerCase().replace(/\s+/g, '_');
    return this.timeZones.filter((zone) => zone.toLowerCase().includes(term)).slice(0, 50);
  });

  async ngOnInit(): Promise<void> {
    const profile = this.profiles.profile() ?? (await this.profiles.load());
    this.profileForm.setValue({ givenName: profile.givenName, familyName: profile.familyName, alias: profile.alias });
    this.dayForm.setValue({
      timezone: profile.settings.timezone,
      cutoffTime: profile.settings.cutoffTime,
      correctionWindowDays: profile.settings.correctionWindowDays,
      recommendedTasks: profile.settings.recommendedTasks,
    });
    this.loading.set(false);
  }

  protected languageLabel(language: Language): TranslationKey {
    return `lang.${language}`;
  }

  protected async saveProfile(): Promise<void> {
    this.profileForm.markAllAsTouched();
    if (this.profileForm.invalid) {
      return;
    }
    const value = this.profileForm.getRawValue();
    await this.save(this.savingProfile, () =>
      this.profiles.updatePersonalData({
        givenName: value.givenName.trim(),
        familyName: value.familyName.trim(),
        alias: value.alias.trim(),
      }),
    );
    this.profileForm.markAsPristine();
  }

  protected async saveDay(): Promise<void> {
    this.dayForm.markAllAsTouched();
    const value = this.dayForm.getRawValue();
    if (this.dayForm.invalid || !this.timeZones.includes(value.timezone)) {
      this.dayForm.controls.timezone.setErrors({ invalid: true });
      return;
    }
    await this.save(this.savingDay, () =>
      this.profiles.updateSettings({
        timezone: value.timezone,
        cutoffTime: value.cutoffTime,
        correctionWindowDays: Number(value.correctionWindowDays),
        recommendedTasks: Number(value.recommendedTasks),
      }),
    );
    this.dayForm.markAsPristine();
  }

  protected async toggleWorklog(enabled: boolean): Promise<void> {
    await this.save(signal(false), () => this.profiles.updateSettings({ worklogEnabled: enabled }));
  }

  protected openHorizons(): void {
    this.dialog.open(HorizonsDialog, { width: '760px', maxWidth: '95vw' });
  }

  protected signOut(): void {
    this.profiles.clear();
    void this.auth.signOut();
  }

  private async save(saving: WritableSignal<boolean>, action: () => Promise<unknown>): Promise<void> {
    saving.set(true);
    try {
      await action();
      this.snackBar.open(this.i18n.translate('settings.saved'), undefined, { duration: 3000 });
    } catch (error) {
      const conflict = error instanceof ApiError && error.code === 'CONCURRENT_MODIFICATION';
      this.snackBar.open(this.i18n.translate(conflict ? 'settings.conflict' : 'error.generic'), undefined, {
        duration: 4000,
      });
    } finally {
      saving.set(false);
    }
  }
}
