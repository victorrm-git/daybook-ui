import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { Language, SUPPORTED_LANGUAGES, TRANSLATIONS, TranslationKey } from './translations';

const STORAGE_KEY = 'daybook.language';

/** Lightweight runtime i18n: dictionaries in code, language switchable without reload. */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);
  private readonly languageSignal = signal<Language>(this.initialLanguage());

  readonly language = this.languageSignal.asReadonly();
  private readonly dictionary = computed(() => TRANSLATIONS[this.languageSignal()]);

  constructor() {
    effect(() => {
      const lang = this.languageSignal();
      this.document.documentElement.lang = lang;
      try {
        localStorage.setItem(STORAGE_KEY, lang);
      } catch {
        // Storage may be unavailable (private mode); the language still works for this session.
      }
    });
  }

  setLanguage(language: Language): void {
    this.languageSignal.set(language);
  }

  translate(key: TranslationKey, params?: Record<string, string | number>): string {
    let text = this.dictionary()[key] ?? key;
    if (params) {
      for (const [name, value] of Object.entries(params)) {
        text = text.replaceAll(`{${name}}`, String(value));
      }
    }
    return text;
  }

  private initialLanguage(): Language {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as Language | null;
      if (stored && SUPPORTED_LANGUAGES.includes(stored)) {
        return stored;
      }
    } catch {
      // Ignore storage errors.
    }
    const browser = (navigator.language ?? 'en').slice(0, 2) as Language;
    return SUPPORTED_LANGUAGES.includes(browser) ? browser : 'en';
  }
}
