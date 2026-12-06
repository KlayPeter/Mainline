const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function parseDateOnly(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}

export function isDateOnly(value: string): boolean {
  if (!DATE_ONLY_PATTERN.test(value)) {
    return false;
  }

  const { year, month, day } = parseDateOnly(value);
  const parsed = new Date(year, month - 1, day);

  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

export function getLocalDate(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function getLocalDateFromIso(iso: string): string {
  return getLocalDate(new Date(iso));
}

export function addDays(date: string, days: number): string {
  const { year, month, day } = parseDateOnly(date);
  const shifted = new Date(year, month - 1, day + days);

  return `${shifted.getFullYear()}-${pad(shifted.getMonth() + 1)}-${pad(shifted.getDate())}`;
}

export function localDateTimeIso(
  date: string,
  dayOffset = 0,
  hour = 0,
  minute = 0,
): string {
  const { year, month, day } = parseDateOnly(date);

  return new Date(year, month - 1, day + dayOffset, hour, minute, 0, 0).toISOString();
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function isPast(iso: string, now: Date): boolean {
  const timestamp = Date.parse(iso);

  return Number.isNaN(timestamp) || timestamp <= now.getTime();
}
