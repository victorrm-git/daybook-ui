/** Adds days to an ISO date (YYYY-MM-DD) without time zone shifts. */
export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

/** ISO date as a local Date at noon, safe to format with DatePipe. */
export function isoToDate(isoDate: string): Date {
  return new Date(`${isoDate}T12:00:00`);
}
