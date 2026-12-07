"use client";

import { useQuery } from "convex/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAuthGate } from "@/components/AuthGateMessage";
import { useNotebookFocus } from "@/components/NotebookFocusContext";
import { OpenTasksListPanel } from "@/components/OpenTasksListPanel";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const cream = "#FFFDF7";
const SCROLL_SPEED_PX_PER_SEC = 48;
/** התחלה גבוהה כדי למלא מסך רחב גם לפני מדידה מדויקת */
const INITIAL_COPIES = 10;

type TickerItem = {
  taskId: string;
  projectName: string;
  taskText: string;
};

function TickerButtons({
  items,
  keyPrefix,
  onOpen,
}: {
  items: TickerItem[];
  keyPrefix: string;
  onOpen: (taskId: Id<"notebookTasks">) => void;
}) {
  return (
    <>
      {items.map((item, index) => (
        <button
          key={`${keyPrefix}-${item.taskId}-${index}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(item.taskId as Id<"notebookTasks">);
          }}
          className="inline-flex items-baseline gap-1 whitespace-nowrap px-6 py-0.5 rounded-lg hover:bg-black/5 transition-colors text-right cursor-pointer"
          dir="rtl"
          aria-label={`פתח משימות של ${item.projectName}`}
        >
          <strong className="font-bold text-black">{item.projectName}:</strong>
          <span className="font-normal text-black">{item.taskText}</span>
          <span className="text-black/30 mx-2" aria-hidden={true}>
            •
          </span>
        </button>
      ))}
    </>
  );
}

function repeatList(source: TickerItem[], times: number): TickerItem[] {
  const out: TickerItem[] = [];
  for (let i = 0; i < times; i++) {
    for (const item of source) out.push(item);
  }
  return out;
}

export function OpenTasksTicker() {
  const { isAuthenticated } = useAuthGate();
  const { requestOpenTask } = useNotebookFocus();
  const items = useQuery(
    api.notebookTaskEntries.listOpenTasksForTicker,
    isAuthenticated ? {} : "skip"
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const segmentRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const pausedRef = useRef(false);

  const [paused, setPaused] = useState(false);
  const [copies, setCopies] = useState(INITIAL_COPIES);
  const [filled, setFilled] = useState(false);
  const [listOpen, setListOpen] = useState(false);

  const sourceItems = useMemo(
    () => (items && items.length > 0 ? (items as TickerItem[]) : []),
    [items]
  );

  const segmentItems = useMemo(
    () => (sourceItems.length === 0 ? [] : repeatList(sourceItems, copies)),
    [sourceItems, copies]
  );

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    setCopies(INITIAL_COPIES);
    setFilled(false);
    offsetRef.current = 0;
  }, [sourceItems]);

  /**
   * באג קודם: אם clientWidth היה 0 בפריים הראשון, הקוד סימן ready בלי להרחיב תוכן
   * → מקטע קצר מהסרגל → רווח ריק אחרי הפרויקט האחרון.
   * עכשיו: לא מסמנים filled עד שיש מדידה אמיתית ו־segmentWidth >= containerWidth.
   */
  useLayoutEffect(() => {
    const root = rootRef.current;
    const segment = segmentRef.current;
    if (!root || !segment || sourceItems.length === 0) return;

    const ensureFilled = () => {
      const containerW = root.clientWidth;
      // סכום רוחבי הכפתורים — אמין יותר מ-scrollWidth על flex
      let contentW = 0;
      for (const child of Array.from(segment.children)) {
        contentW += (child as HTMLElement).getBoundingClientRect().width;
      }
      if (contentW <= 0) {
        contentW = segment.scrollWidth;
      }

      if (containerW <= 0) {
        setFilled(false);
        return;
      }

      if (contentW < containerW + 16) {
        setFilled(false);
        setCopies((c) => (c >= 80 ? c : c + 2));
        return;
      }

      setFilled(true);
    };

    ensureFilled();
    const ro = new ResizeObserver(() => ensureFilled());
    ro.observe(root);
    ro.observe(segment);
    return () => ro.disconnect();
  }, [segmentItems, sourceItems, copies]);

  useEffect(() => {
    if (!filled || segmentItems.length === 0) return;

    const track = trackRef.current;
    const segment = segmentRef.current;
    if (!track || !segment) return;

    // מתחילים ב־-segW כדי שמקטע B ימלא את המסך ומקטע A יהיה משמאל (נכנס משמאל→ימין)
    const initialW = segment.getBoundingClientRect().width;
    offsetRef.current = initialW > 0 ? -initialW : 0;
    track.style.transform = `translate3d(${offsetRef.current}px,0,0)`;

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.048, (now - last) / 1000);
      last = now;

      const segW = segment.getBoundingClientRect().width;
      if (!pausedRef.current && segW > 1) {
        // משמאל לימין: המסילה זזה ימינה, פרויקטים חדשים נכנסים משמאל
        offsetRef.current += SCROLL_SPEED_PX_PER_SEC * dt;
        while (offsetRef.current >= 0) {
          offsetRef.current -= segW;
        }
        track.style.transform = `translate3d(${offsetRef.current}px,0,0)`;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [filled, segmentItems]);

  useEffect(() => {
    if (!listOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setListOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [listOpen]);

  const openList = () => setListOpen(true);

  // בלי התחברות מלאה — לא חוסמים את הדף; הסרגל פשוט לא מוצג
  if (!isAuthenticated) {
    return null;
  }

  if (items === undefined) {
    return (
      <div
        className="w-full rounded-2xl border-2 border-black overflow-hidden px-4 py-2.5"
        style={{ backgroundColor: cream }}
        aria-hidden={true}
      >
        <p className="text-sm text-black/40 text-center">טוען פרויקטים...</p>
      </div>
    );
  }

  if (sourceItems.length === 0) {
    return (
      <>
        <div
          className="relative w-full rounded-2xl border-2 border-black overflow-hidden"
          style={{ backgroundColor: cream }}
        >
          <button
            type="button"
            onClick={openList}
            className="w-full px-4 py-2.5 text-sm text-black/50 text-center hover:bg-black/5 transition-colors"
            aria-label="פתח רשימת פרויקטים ומשימות"
            title="לחצו על שולי הסרגל לפתיחת הרשימה"
          >
            אין משימות פתוחות כרגע
          </button>
          <EdgeHitZones onOpen={openList} />
        </div>
        <OpenTasksListPanel open={listOpen} onClose={() => setListOpen(false)} />
        {listOpen && (
          <button
            type="button"
            className="fixed inset-0 bg-black/10"
            style={{
              // משאירים פנויים את חלונית המחברת וחלונית המשימה בצד (מתחת לרשימה)
              clipPath: "inset(0 calc(min(30vw, 380px) + min(28vw, 380px) + 3rem) 0 0)",
              zIndex: 45,
            }}
            aria-label="סגור רשימה"
            onClick={() => setListOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div
        ref={rootRef}
        className="open-tasks-ticker-root relative w-full rounded-2xl border-2 border-black overflow-hidden"
        style={{ backgroundColor: cream }}
        dir="ltr"
        aria-label="סרגל פרויקטים עם משימות פתוחות"
        data-copies={copies}
        data-filled={filled ? "1" : "0"}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setPaused(false);
          }
        }}
      >
        <div ref={trackRef} className="open-tasks-ticker-track py-2.5 text-sm">
          <div ref={segmentRef} className="open-tasks-ticker-group">
            <TickerButtons items={segmentItems} keyPrefix="a" onOpen={requestOpenTask} />
          </div>
          <div className="open-tasks-ticker-group" aria-hidden={true}>
            <TickerButtons items={segmentItems} keyPrefix="b" onOpen={requestOpenTask} />
          </div>
        </div>
        <EdgeHitZones onOpen={openList} />
      </div>
      <OpenTasksListPanel open={listOpen} onClose={() => setListOpen(false)} />
      {listOpen && (
        <button
          type="button"
          className="fixed inset-0 bg-black/10"
          style={{
            // משאירים פנויים את חלונית המחברת וחלונית המשימה בצד (מתחת לרשימה)
            clipPath: "inset(0 calc(min(30vw, 380px) + min(28vw, 380px) + 3rem) 0 0)",
            zIndex: 45,
          }}
          aria-label="סגור רשימה"
          onClick={() => setListOpen(false)}
        />
      )}
    </>
  );
}

/** אזורי לחיצה על שולי הסרגל (למעלה/למטה/שמאל/ימין) */
function EdgeHitZones({ onOpen }: { onOpen: () => void }) {
  const edgeClass =
    "absolute z-10 bg-transparent hover:bg-black/[0.03] transition-colors cursor-pointer";

  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        className={`${edgeClass} left-0 right-0 top-0 h-2.5`}
        aria-label="פתח רשימת פרויקטים ומשימות"
        title="לחצו על שולי הסרגל לפתיחת הרשימה"
      />
      <button
        type="button"
        onClick={onOpen}
        className={`${edgeClass} left-0 right-0 bottom-0 h-2.5`}
        aria-label="פתח רשימת פרויקטים ומשימות"
        title="לחצו על שולי הסרגל לפתיחת הרשימה"
      />
      <button
        type="button"
        onClick={onOpen}
        className={`${edgeClass} left-0 top-0 bottom-0 w-3`}
        aria-label="פתח רשימת פרויקטים ומשימות"
        title="לחצו על שולי הסרגל לפתיחת הרשימה"
      />
      <button
        type="button"
        onClick={onOpen}
        className={`${edgeClass} right-0 top-0 bottom-0 w-3`}
        aria-label="פתח רשימת פרויקטים ומשימות"
        title="לחצו על שולי הסרגל לפתיחת הרשימה"
      />
    </>
  );
}
