import { weekdayLabel } from './weekday-labels';

describe('weekdayLabel', () => {
  it('returns localised weekday names', () => {
    expect(weekdayLabel('MONDAY', 'en', 'long')).toBe('Monday');
    expect(weekdayLabel('SUNDAY', 'en', 'long')).toBe('Sunday');
    expect(weekdayLabel('WEDNESDAY', 'es', 'long')).toBe('miércoles');
  });
});
