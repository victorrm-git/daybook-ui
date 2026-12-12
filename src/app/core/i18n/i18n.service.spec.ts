import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';

describe('I18nService', () => {
  it('translates and interpolates in the selected language', () => {
    const service = TestBed.inject(I18nService);
    service.setLanguage('en');
    expect(service.translate('home.greeting', { alias: 'victor' })).toBe('Hi, victor');
    service.setLanguage('es');
    expect(service.translate('home.greeting', { alias: 'victor' })).toBe('Hola, victor');
  });
});
