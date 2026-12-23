const MINUTE_MS = 60_000;

export const DEFAULT_REMINDER_MINUTES = 180;

export const REMINDER_INTERVAL_OPTIONS = [
  { minutes: 30, label: "כל חצי שעה" },
  { minutes: 60, label: "כל שעה" },
  { minutes: 120, label: "כל שעתיים" },
  { minutes: 180, label: "כל 3 שעות" },
  { minutes: 240, label: "כל 4 שעות" },
  { minutes: 360, label: "כל 6 שעות" },
  { minutes: 480, label: "כל 8 שעות" },
  { minutes: 1440, label: "פעם ביום" },
] as const;

export const REMINDER_LAST_KEY = "openTasksReminder.lastAt";
const REMINDER_INTERVAL_KEY = "openTasksReminder.intervalMinutes";

/** ערך לא מוכר או חסר חוזר לברירת המחדל */
export function parseIntervalMinutes(raw: string | null): number {
  const value = Number(raw);
  return REMINDER_INTERVAL_OPTIONS.some((option) => option.minutes === value)
    ? value
    : DEFAULT_REMINDER_MINUTES;
}

/** זמן חסר, פגום או עתידי (שעון שהוזז) מחזיר null – ואז מתחילים לספור מחדש */
export function parseLastAt(raw: string | null, now: number): number | null {
  const value = Number(raw);
  return raw && Number.isFinite(value) && value > 0 && value <= now ? value : null;
}

export function isReminderDue(lastAt: number, intervalMinutes: number, now: number): boolean {
  return now - lastAt >= intervalMinutes * MINUTE_MS;
}

function readItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // אחסון חסום בדפדפן – התזמון פשוט לא יישמר
  }
}

export function loadIntervalMinutes(): number {
  return parseIntervalMinutes(readItem(REMINDER_INTERVAL_KEY));
}

export function saveIntervalMinutes(minutes: number): void {
  writeItem(REMINDER_INTERVAL_KEY, String(minutes));
}

export function loadLastAt(now: number): number | null {
  return parseLastAt(readItem(REMINDER_LAST_KEY), now);
}

export function saveLastAt(now: number): void {
  writeItem(REMINDER_LAST_KEY, String(now));
}
