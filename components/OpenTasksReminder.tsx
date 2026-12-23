"use client";

import { Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DEFAULT_REMINDER_MINUTES,
  isReminderDue,
  loadIntervalMinutes,
  loadLastAt,
  REMINDER_INTERVAL_OPTIONS,
  REMINDER_LAST_KEY,
  saveIntervalMinutes,
  saveLastAt,
} from "@/lib/openTasksReminder";

const cream = "#FFFDF7";
const CHECK_EVERY_MS = 15_000;

type OpenTasksReminderProps = {
  /** false עד שהמשתמש מחובר והנתונים נטענו */
  ready: boolean;
  /** true בזמן עריכה או כשחלונית אחרת פתוחה – התזכורת ממתינה */
  suspended: boolean;
  projectsWithTasks: number;
  siteOrgRequired: number;
  siteOrgInDrawing: number;
  onCheck: () => void;
};

export function OpenTasksReminder({
  ready,
  suspended,
  projectsWithTasks,
  siteOrgRequired,
  siteOrgInDrawing,
  onCheck,
}: OpenTasksReminderProps) {
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [intervalMinutes, setIntervalMinutes] = useState(DEFAULT_REMINDER_MINUTES);
  const okButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!ready || suspended || open) {
      return;
    }

    const check = () => {
      const now = Date.now();
      const lastAt = loadLastAt(now);
      if (lastAt === null) {
        saveLastAt(now);
        return;
      }
      const minutes = loadIntervalMinutes();
      if (isReminderDue(lastAt, minutes, now)) {
        setIntervalMinutes(minutes);
        setSettingsOpen(false);
        setOpen(true);
      }
    };

    check();
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    // דפדפנים מאטים טיימרים ברקע – בודקים שוב כשחוזרים ללשונית
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [ready, suspended, open]);

  // נסגרה בלשונית אחרת – סוגרים גם כאן
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === REMINDER_LAST_KEY) {
        setOpen(false);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const close = () => {
    saveLastAt(Date.now());
    setOpen(false);
  };

  const rows = [
    { label: "תוכניות עם משימות", count: projectsWithTasks, background: "#FFFFFF" },
    { label: "נדרש ארגון אתר", count: siteOrgRequired, background: "#FCBAAC" },
    { label: "ארגון אתר בשרטוט", count: siteOrgInDrawing, background: "#FEF9C3" },
  ];

  return (
    <Dialog
      open={open && ready}
      onOpenChange={(next) => {
        if (!next) {
          close();
        }
      }}
    >
      <DialogContent
        className="w-[calc(100%-2rem)] max-w-sm rounded-2xl border-2 border-black p-5 sm:rounded-2xl"
        style={{ backgroundColor: cream }}
        dir="rtl"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          okButtonRef.current?.focus();
        }}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-center text-sm font-medium text-black/60">
            תזכורת
          </DialogTitle>
          <DialogDescription className="text-center text-xl font-semibold text-black">
            בדוק משימות פתוחות
          </DialogDescription>
        </DialogHeader>

        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li
              key={row.label}
              className="flex items-center justify-between rounded-xl border border-black/20 px-3 py-2 text-sm font-medium text-black"
              style={{ backgroundColor: row.background }}
            >
              <span>{row.label}</span>
              <span className="text-base font-bold">{row.count}</span>
            </li>
          ))}
        </ul>

        <div className="flex justify-center gap-3">
          <button
            ref={okButtonRef}
            type="button"
            onClick={close}
            className="rounded-2xl border-2 border-black bg-transparent px-6 py-2 text-sm font-medium text-black hover:bg-black/5"
          >
            בסדר
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              onCheck();
            }}
            className="rounded-2xl border-2 border-black bg-black px-6 py-2 text-sm font-medium text-white hover:bg-black/90"
          >
            בדיקה
          </button>
        </div>

        <div className="flex flex-col items-center gap-2 border-t border-black/10 pt-3">
          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-expanded={settingsOpen}
            className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-medium text-black/70 hover:bg-black/5 hover:text-black"
          >
            <Clock className="size-3.5" aria-hidden={true} />
            הגדרת תזמון
          </button>
          {settingsOpen ? (
            <label className="flex items-center gap-2 text-sm text-black">
              הצג תזכורת
              <select
                value={intervalMinutes}
                onChange={(event) => {
                  const minutes = Number(event.target.value);
                  setIntervalMinutes(minutes);
                  saveIntervalMinutes(minutes);
                }}
                className="rounded-xl border-2 border-black bg-white px-2 py-1.5 text-sm"
              >
                {REMINDER_INTERVAL_OPTIONS.map((option) => (
                  <option key={option.minutes} value={option.minutes}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
