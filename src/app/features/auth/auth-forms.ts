import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { TranslationKey } from '../../core/i18n/translations';

/** Same policy as the user pool: 8+ chars, upper case, lower case and a digit. */
export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
export const ALIAS_PATTERN = /^[A-Za-z0-9_-]{3,30}$/;

export function matchValidator(field: string, confirmField: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const value = group.get(field)?.value;
    const confirm = group.get(confirmField)?.value;
    return value && confirm && value !== confirm ? { passwordMismatch: true } : null;
  };
}

/** Maps the first validation error of a control to a translation key. */
export function errorKey(
  control: AbstractControl | null,
  patternKey: TranslationKey = 'validation.pattern',
): TranslationKey | null {
  if (!control || !control.errors || !(control.touched || control.dirty)) {
    return null;
  }
  const errors = control.errors;
  if (errors['required']) return 'validation.required';
  if (errors['email']) return 'validation.email';
  if (errors['minlength']) return 'validation.minlength';
  if (errors['maxlength']) return 'validation.maxlength';
  if (errors['pattern']) return patternKey;
  return null;
}
