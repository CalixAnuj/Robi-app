export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayKey(): string {
  return formatDateKey(new Date());
}

export function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function addDays(dateStr: string, delta: number): string {
  const dt = parseDateKey(dateStr);
  dt.setDate(dt.getDate() + delta);
  return formatDateKey(dt);
}

export function diffDays(a: string, b: string): number {
  const da = parseDateKey(a);
  const db = parseDateKey(b);
  const msPerDay = 86400000;
  return Math.round((db.getTime() - da.getTime()) / msPerDay);
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

export function getDateFromDayOfYear(year: number, dayOfYear: number): string {
  const dt = new Date(year, 0, dayOfYear);
  return formatDateKey(dt);
}

export function getYearDayEntries(year: number): { dayNumber: number; dateStr: string; month: number; dayOfMonth: number }[] {
  const total = getDaysInYear(year);
  const out: { dayNumber: number; dateStr: string; month: number; dayOfMonth: number }[] = [];
  for (let i = 1; i <= total; i++) {
    const dt = new Date(year, 0, i);
    out.push({
      dayNumber: i,
      dateStr: formatDateKey(dt),
      month: dt.getMonth(),
      dayOfMonth: dt.getDate(),
    });
  }
  return out;
}

export function formatShortDate(dateStr: string): string {
  const dt = parseDateKey(dateStr);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatDisplayDate(dateStr: string): string {
  const dt = parseDateKey(dateStr);
  return dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatFeedTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function getMonthIndexFromDate(dateStr: string): number {
  return parseDateKey(dateStr).getMonth();
}

export function isDateAfter(a: string, b: string): boolean {
  return a > b;
}

export function isDateBefore(a: string, b: string): boolean {
  return a < b;
}
