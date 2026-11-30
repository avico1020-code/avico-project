"use client";

import { useAuth } from "@clerk/nextjs";
import { useAction, useMutation, useQuery } from "convex/react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/convex/_generated/api";

const cream = "#FFFDF7";

type OutlookEvent = {
  id: string;
  subject: string;
  bodyPreview: string;
  location: string;
  start: string;
  end: string;
  timeZone: string;
  isAllDay: boolean;
  webLink: string;
};

function toLocalInputValue(graphDateTime: string): string {
  if (!graphDateTime) return "";
  // Graph often returns "2026-11-30T09:00:00.0000000" without Z
  const normalized = graphDateTime.endsWith("Z")
    ? graphDateTime
    : graphDateTime.includes("+") || graphDateTime.includes("-", 10)
      ? graphDateTime
      : `${graphDateTime}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) {
    return graphDateTime.slice(0, 16);
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInputValue(local: string): string {
  // Send as local wall time without Z; Graph + Asia/Jerusalem timezone
  if (!local) return "";
  return local.length === 16 ? `${local}:00` : local;
}

function formatDisplayRange(start: string, end: string): string {
  try {
    const s = toLocalInputValue(start);
    const e = toLocalInputValue(end);
    if (!s) return "";
    const [sd, st] = s.split("T");
    const [ed, et] = e.split("T");
    if (sd === ed) return `${sd} · ${st}–${et}`;
    return `${sd} ${st} → ${ed} ${et}`;
  } catch {
    return `${start} – ${end}`;
  }
}

type OutlookEventsPanelProps = {
  open: boolean;
  onClose: () => void;
};

export function OutlookEventsPanel({ open, onClose }: OutlookEventsPanelProps) {
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const status = useQuery(api.outlook.getConnectionStatus, isSignedIn ? {} : "skip");
  const disconnect = useMutation(api.outlook.disconnect);
  const listEvents = useAction(api.outlook.listEvents);
  const createEvent = useAction(api.outlook.createEvent);
  const updateEvent = useAction(api.outlook.updateEvent);
  const deleteEvent = useAction(api.outlook.deleteEvent);

  const [events, setEvents] = useState<OutlookEvent[] | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [location, setLocation] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setSubject("");
    setStart("");
    setEnd("");
    setLocation("");
    setBody("");
  };

  const refreshEvents = useCallback(async () => {
    if (!isSignedIn || !status?.connected) {
      setEvents(null);
      return;
    }
    setLoadingEvents(true);
    setError("");
    try {
      const result = await listEvents({ daysAhead: 14 });
      setEvents(result as OutlookEvent[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "טעינת אירועים נכשלה");
      setEvents([]);
    } finally {
      setLoadingEvents(false);
    }
  }, [isSignedIn, status?.connected, listEvents]);

  useEffect(() => {
    if (!open) return;
    void refreshEvents();
  }, [open, refreshEvents]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const outlook = params.get("outlook");
    if (!outlook) return;

    const messages: Record<string, string> = {
      connected: "Outlook חובר בהצלחה",
      denied: "ההרשאה ל-Outlook נדחתה",
      error: "שגיאה בחיבור Outlook",
      config: "חסרים מפתחות Microsoft ב-.env.local — ראו docs/OUTLOOK_SETUP.md",
      signin: "יש להתחבר לאפליקציה לפני חיבור Outlook",
      norefresh: "Microsoft לא החזיר refresh token — בדקו offline_access",
      convexauth: "לא התקבל JWT ל-Convex — בדקו JWT Template בשם convex ב-Clerk",
    };
    setBanner(messages[outlook] ?? "");
    params.delete("outlook");
    const next = `${window.location.pathname}${params.toString() ? `?${params}` : ""}`;
    window.history.replaceState({}, "", next);
  }, []);

  if (!open) return null;

  const handleConnect = () => {
    window.location.href = "/api/outlook/connect";
  };

  const handleDisconnect = async () => {
    if (!window.confirm("לנתק את יומן Outlook מהאפליקציה?")) return;
    await disconnect({});
    setEvents(null);
    resetForm();
  };

  const handleStartAdd = () => {
    setEditingId(null);
    setSubject("");
    setLocation("");
    setBody("");
    const now = new Date();
    now.setMinutes(0, 0, 0);
    now.setHours(now.getHours() + 1);
    const endDt = new Date(now);
    endDt.setHours(endDt.getHours() + 1);
    const pad = (n: number) => String(n).padStart(2, "0");
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    setStart(fmt(now));
    setEnd(fmt(endDt));
    setIsAdding(true);
  };

  const handleStartEdit = (event: OutlookEvent) => {
    setIsAdding(false);
    setEditingId(event.id);
    setSubject(event.subject);
    setStart(toLocalInputValue(event.start));
    setEnd(toLocalInputValue(event.end));
    setLocation(event.location);
    setBody(event.bodyPreview);
  };

  const handleSave = async () => {
    const trimmed = subject.trim();
    if (!trimmed || !start || !end) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        subject: trimmed,
        start: fromLocalInputValue(start),
        end: fromLocalInputValue(end),
        location: location.trim() || undefined,
        body: body.trim() || undefined,
        timeZone: "Asia/Jerusalem",
      };
      if (editingId) {
        await updateEvent({ eventId: editingId, ...payload });
      } else {
        await createEvent(payload);
      }
      resetForm();
      await refreshEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "שמירת האירוע נכשלה");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (eventId: string) => {
    if (!window.confirm("למחוק את האירוע מ-Outlook?")) return;
    setError("");
    try {
      await deleteEvent({ eventId });
      if (editingId === eventId) resetForm();
      await refreshEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "מחיקה נכשלה");
    }
  };

  return (
    <aside
      className="fixed top-[10.5rem] bottom-4 z-20 w-[30vw] min-w-[240px] max-w-[380px] rounded-2xl border-2 border-black p-5 flex flex-col overflow-hidden shadow-lg"
      style={{
        backgroundColor: cream,
        left: "calc(6rem + 1.5rem)",
      }}
      aria-label="אירועי Outlook"
      dir="rtl"
    >
      <div className="mb-3 flex flex-row items-center justify-between gap-2 shrink-0">
        <h2 className="text-xl font-semibold text-black">אירועים</h2>
        <button
          type="button"
          onClick={onClose}
          className="text-black/70 hover:text-black text-sm"
          aria-label="סגור"
        >
          ✕
        </button>
      </div>

      {banner && (
        <p className="mb-2 text-xs text-black/70 rounded-xl border border-black/15 bg-white/80 px-3 py-2">
          {banner}
        </p>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3">
        {!isAuthLoaded ? (
          <p className="text-sm text-black/50 text-center py-2">טוען...</p>
        ) : !isSignedIn ? (
          <p className="text-sm text-black/60 text-center py-2">יש להתחבר כדי לחבר Outlook</p>
        ) : status === undefined ? (
          <p className="text-sm text-black/50 text-center py-2">טוען...</p>
        ) : !status.connected ? (
          <div className="flex flex-col gap-3 items-stretch">
            <p className="text-sm text-black/70 text-center">
              חברו את יומן Outlook של העבודה (בנפרד מחשבון הכניסה לאפליקציה).
            </p>
            <button
              type="button"
              onClick={handleConnect}
              className="rounded-2xl border-2 border-black bg-transparent text-black font-medium px-4 py-2.5 hover:bg-black/5 transition-colors"
            >
              חבר Outlook
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-row items-center justify-between gap-2 rounded-xl border border-black/15 bg-white/70 px-3 py-2">
              <div className="min-w-0">
                <p className="text-xs text-black/50">מחובר כ־</p>
                <p className="text-sm font-medium text-black truncate">{status.msAccountEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleDisconnect()}
                className="shrink-0 rounded-xl border border-red-600 text-red-700 text-xs px-2 py-1 hover:bg-red-50"
              >
                נתק
              </button>
            </div>

            <div className="flex flex-row items-center justify-between gap-2">
              <p className="text-sm font-semibold text-black">14 הימים הקרובים</p>
              <button
                type="button"
                onClick={handleStartAdd}
                className="w-9 h-9 rounded-full border-2 border-black bg-transparent text-black flex items-center justify-center hover:bg-black/5"
                aria-label="הוסף אירוע"
                title="הוסף אירוע"
              >
                <Plus className="size-4" aria-hidden={true} />
              </button>
            </div>

            {(isAdding || editingId) && (
              <div className="flex flex-col gap-2 rounded-xl border border-black/20 bg-white px-3 py-2">
                <p className="text-sm font-medium text-black">
                  {editingId ? "עריכת אירוע" : "אירוע חדש"}
                </p>
                <label className="text-xs text-black/60" htmlFor="outlook-subject">
                  כותרת
                </label>
                <input
                  id="outlook-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="rounded-xl border-2 border-black bg-transparent px-3 py-1.5 text-sm text-black"
                  dir="rtl"
                />
                <label className="text-xs text-black/60" htmlFor="outlook-start">
                  התחלה
                </label>
                <input
                  id="outlook-start"
                  type="datetime-local"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className="rounded-xl border-2 border-black bg-transparent px-3 py-1.5 text-sm text-black"
                />
                <label className="text-xs text-black/60" htmlFor="outlook-end">
                  סיום
                </label>
                <input
                  id="outlook-end"
                  type="datetime-local"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  className="rounded-xl border-2 border-black bg-transparent px-3 py-1.5 text-sm text-black"
                />
                <label className="text-xs text-black/60" htmlFor="outlook-location">
                  מיקום
                </label>
                <input
                  id="outlook-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="rounded-xl border-2 border-black bg-transparent px-3 py-1.5 text-sm text-black"
                  dir="rtl"
                />
                <label className="text-xs text-black/60" htmlFor="outlook-body">
                  הערות
                </label>
                <textarea
                  id="outlook-body"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={2}
                  className="rounded-xl border-2 border-black bg-transparent px-3 py-1.5 text-sm text-black resize-none"
                  dir="rtl"
                />
                <div className="flex flex-row gap-2 justify-end">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-2xl border-2 border-black px-3 py-1 text-xs hover:bg-black/5"
                    disabled={saving}
                  >
                    ביטול
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving || !subject.trim() || !start || !end}
                    className="rounded-2xl border-2 border-black bg-black text-white px-3 py-1 text-xs disabled:opacity-50"
                  >
                    {saving ? "שומר..." : "שמור"}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs text-red-700 rounded-xl border border-red-300 bg-red-50 px-3 py-2">
                {error}
              </p>
            )}

            {loadingEvents ? (
              <p className="text-sm text-black/50 text-center py-2">טוען אירועים...</p>
            ) : events && events.length === 0 ? (
              <p className="text-sm text-black/50 text-center py-2">
                אין אירועים ב־14 הימים הקרובים
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(events ?? []).map((event) => (
                  <li
                    key={event.id}
                    className="rounded-xl border border-black/20 bg-white px-3 py-2 flex flex-col gap-1"
                  >
                    <div className="flex flex-row items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-black truncate">{event.subject}</p>
                        <p className="text-xs text-black/60">
                          {formatDisplayRange(event.start, event.end)}
                        </p>
                        {event.location ? (
                          <p className="text-xs text-black/50 truncate">{event.location}</p>
                        ) : null}
                      </div>
                      <div className="flex flex-row gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(event)}
                          className="p-1.5 rounded-lg border border-black/20 hover:bg-black/5"
                          aria-label={`ערוך ${event.subject}`}
                        >
                          <Pencil className="size-3.5" aria-hidden={true} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(event.id)}
                          className="p-1.5 rounded-lg border border-red-300 text-red-700 hover:bg-red-50"
                          aria-label={`מחק ${event.subject}`}
                        >
                          <Trash2 className="size-3.5" aria-hidden={true} />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
