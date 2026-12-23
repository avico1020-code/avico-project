import { describe, expect, it } from "vitest";
import {
  DEFAULT_REMINDER_MINUTES,
  isReminderDue,
  parseIntervalMinutes,
  parseLastAt,
} from "./openTasksReminder";

const HOUR = 3_600_000;
const NOW = 1_800_000_000_000;

describe("openTasksReminder", () => {
  it("defaults to every 3 hours", () => {
    expect(DEFAULT_REMINDER_MINUTES).toBe(180);
    expect(parseIntervalMinutes(null)).toBe(180);
    expect(parseIntervalMinutes("abc")).toBe(180);
    expect(parseIntervalMinutes("7")).toBe(180);
  });

  it("keeps a saved interval", () => {
    expect(parseIntervalMinutes("60")).toBe(60);
  });

  it("is due exactly when the interval has passed", () => {
    expect(isReminderDue(NOW - 3 * HOUR + 1, 180, NOW)).toBe(false);
    expect(isReminderDue(NOW - 3 * HOUR, 180, NOW)).toBe(true);
  });

  it("ignores missing, broken and future timestamps", () => {
    expect(parseLastAt(null, NOW)).toBeNull();
    expect(parseLastAt("abc", NOW)).toBeNull();
    expect(parseLastAt(String(NOW + HOUR), NOW)).toBeNull();
    expect(parseLastAt(String(NOW - HOUR), NOW)).toBe(NOW - HOUR);
  });
});
