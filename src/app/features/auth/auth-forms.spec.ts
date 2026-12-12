import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ALIAS_PATTERN, PASSWORD_PATTERN, errorKey, matchValidator } from './auth-forms';

describe('auth-forms', () => {
  it('accepts passwords that follow the policy', () => {
    expect(PASSWORD_PATTERN.test('Secret123')).toBe(true);
    expect(PASSWORD_PATTERN.test('secret123')).toBe(false);
    expect(PASSWORD_PATTERN.test('SECRET123')).toBe(false);
    expect(PASSWORD_PATTERN.test('Secret')).toBe(false);
  });

  it('validates aliases', () => {
    expect(ALIAS_PATTERN.test('victor_dev')).toBe(true);
    expect(ALIAS_PATTERN.test('vi')).toBe(false);
    expect(ALIAS_PATTERN.test('víctor')).toBe(false);
  });

  it('detects mismatching passwords', () => {
    const group = new FormGroup(
      { password: new FormControl('Secret123'), repeat: new FormControl('Secret124') },
      { validators: matchValidator('password', 'repeat') },
    );
    expect(group.hasError('passwordMismatch')).toBe(true);
  });

  it('maps errors to translation keys only after interaction', () => {
    const control = new FormControl('', Validators.required);
    expect(errorKey(control)).toBeNull();
    control.markAsTouched();
    expect(errorKey(control)).toBe('validation.required');
  });
});
