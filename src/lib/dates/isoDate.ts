// Shared ISO-date (YYYY-MM-DD) helpers used by the journey form schemas
// and the backup-restore validation. The regex alone accepts impossible
// dates like 2026-13-45 (audit B-13) — `isValidIsoDateString` also checks
// that the calendar date actually exists.

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDateString(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  if (month < 1 || month > 12) return false;
  const daysInMonth = new Date(year, month, 0).getDate();
  return day >= 1 && day <= daysInMonth;
}
