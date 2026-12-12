import { WEEKDAYS, Weekday } from '../models/api.models';

// 2024-01-01 was a Monday: used as a reference to get localised weekday names.
const REFERENCE_MONDAY = Date.UTC(2024, 0, 1, 12);

/** Localised weekday name, e.g. ('MONDAY', 'es', 'short') → 'lun'. */
export function weekdayLabel(day: Weekday, locale: string, width: 'short' | 'long' = 'short'): string {
  const offset = WEEKDAYS.indexOf(day);
  const date = new Date(REFERENCE_MONDAY + offset * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat(locale, { weekday: width, timeZone: 'UTC' }).format(date);
}
