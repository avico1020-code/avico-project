"use client";

import { useMutation, useQuery } from "convex/react";
import { Building2, Download, ListFilter } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AuthGateMessage, useAuthGate } from "@/components/AuthGateMessage";
import { useNotebookFocus } from "@/components/NotebookFocusContext";
import {
  SIGNED_PROTOCOL_STATUS,
  SignedPlansDownloadPrompt,
} from "@/components/SignedPlansDownloadPrompt";
import {
  SiteOrgUpdatePrompt,
  TRAFFIC_DEPT_SIGNATURE_STATUS,
} from "@/components/SiteOrgUpdatePrompt";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * פותח קישור בטאב חדש ברקע (בלי לקפוץ אליו),
 * באמצעות סימולציה של Ctrl/Cmd+לחיצה — כמו פתיחה ידנית ברקע בדפדפן.
 */
function openLinkInBackground(url: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  anchor.style.display = "none";
  document.body.appendChild(anchor);

  const isMac =
    /Mac|iPhone|iPad|iPod/i.test(navigator.platform) ||
    /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);

  anchor.dispatchEvent(
    new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      view: window,
      ctrlKey: !isMac,
      metaKey: isMac,
    })
  );

  anchor.remove();

  // חיזוק: השארת הפוקוס באפליקציה אם הדפדפן בכל זאת העביר אותו
  window.focus();
  window.setTimeout(() => window.focus(), 0);
}

const STATUS_OPTIONS = [
  "בשרטוט",
  "ממתין לאישור לקוח",
  "ממתין לוועדה",
  "סבב חתימות-אגף תנועה",
  "סבב חתימות-משטרה",
  "סבב חתימות-אופיר כהן",
  "פרוטוקול חתום",
  "לשבת עם שירן",
  "ממתין לארגון אתר",
] as const;

const SITE_ORG_REQUIRED_BG = "#FCBAAC";
const SITE_ORG_IN_DRAWING_BG = "#FEF9C3";

const SITE_ORG_OPTIONS = [
  { state: "required" as const, label: "נדרש ארגון אתר", background: SITE_ORG_REQUIRED_BG },
  { state: "inDrawing" as const, label: "ארגון אתר בהכנה", background: SITE_ORG_IN_DRAWING_BG },
  { state: "none" as const, label: "אין צורך", background: undefined },
];

/** הכותרת הארוכה ביותר – קובעת את רוחב כל מסגרות הסטטוס */
const LONGEST_STATUS_LABEL = [...STATUS_OPTIONS, "ללא סטטוס"].reduce((longest, label) =>
  label.length > longest.length ? label : longest
);

/** הכותרת הארוכה ביותר – קובעת את רוחב כל מסגרות ארגון האתר */
const LONGEST_SITE_ORG_LABEL = SITE_ORG_OPTIONS.reduce(
  (longest, opt) => (opt.label.length > longest.length ? opt.label : longest),
  ""
);

type ReviewPanelProps = {
  open: boolean;
  onClose: () => void;
};

type MenuKind = "status" | "siteOrg";
type SiteOrgFilter = "required" | "inDrawing" | "none";

function siteOrganizationLabel(task: {
  needsSiteOrganization?: boolean;
  siteOrganizationInDrawing?: boolean;
}): string {
  if (task.needsSiteOrganization) return "נדרש ארגון אתר";
  if (task.siteOrganizationInDrawing) return "ארגון אתר בהכנה";
  return "אין צורך";
}

function siteOrganizationBackground(task: {
  needsSiteOrganization?: boolean;
  siteOrganizationInDrawing?: boolean;
}): string | undefined {
  if (task.needsSiteOrganization) return SITE_ORG_REQUIRED_BG;
  if (task.siteOrganizationInDrawing) return SITE_ORG_IN_DRAWING_BG;
  return undefined;
}

function siteOrgPendingClass(task: { siteOrganizationUpdatePending?: boolean }): string {
  return task.siteOrganizationUpdatePending === true ? "site-org-pending-blink" : "";
}

function siteOrganizationState(task: {
  needsSiteOrganization?: boolean;
  siteOrganizationInDrawing?: boolean;
}): SiteOrgFilter {
  if (task.needsSiteOrganization) return "required";
  if (task.siteOrganizationInDrawing) return "inDrawing";
  return "none";
}

export function ReviewPanel({ open, onClose }: ReviewPanelProps) {
  const { isLoading: isAuthLoading, needsSignIn, timedOut, isAuthenticated } = useAuthGate();
  const { requestOpenTask } = useNotebookFocus();
  const tasks = useQuery(api.notebookTasks.listForUser, isAuthenticated && open ? {} : "skip");
  const municipalityLinks = useQuery(
    api.notebookTaskLinks.listMunicipalityLinksForUser,
    isAuthenticated && open ? {} : "skip"
  );
  const updateStatus = useMutation(api.notebookTasks.updateStatus);
  const setSiteOrganizationBulk = useMutation(api.notebookTasks.setSiteOrganizationBulk);
  const clearSignedPlansDownloadReminder = useMutation(
    api.notebookTasks.clearSignedPlansDownloadReminder
  );

  const [openMenu, setOpenMenu] = useState<{
    taskId: Id<"notebookTasks">;
    kind: MenuKind;
  } | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterStatuses, setFilterStatuses] = useState<string[]>([]);
  const [filterSiteOrgs, setFilterSiteOrgs] = useState<SiteOrgFilter[]>([]);
  const [filterDropdown, setFilterDropdown] = useState<"status" | "siteOrg" | null>(null);
  const [siteOrgUpdatePromptTaskId, setSiteOrgUpdatePromptTaskId] =
    useState<Id<"notebookTasks"> | null>(null);
  const [signedPlansPromptTaskId, setSignedPlansPromptTaskId] =
    useState<Id<"notebookTasks"> | null>(null);
  const [pendingSignedPlansAfterSiteOrg, setPendingSignedPlansAfterSiteOrg] =
    useState<Id<"notebookTasks"> | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const filterPopupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      setOpenMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!filterOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (filterPopupRef.current?.contains(e.target as Node)) return;
      setFilterOpen(false);
      setFilterDropdown(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (filterDropdown) {
          setFilterDropdown(null);
          return;
        }
        setFilterOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [filterOpen, filterDropdown]);

  useEffect(() => {
    if (!open) {
      setOpenMenu(null);
      setFilterOpen(false);
      setFilterDropdown(null);
    }
  }, [open]);

  const municipalityUrlByTaskId = useMemo(() => {
    const map = new Map<string, string>();
    for (const link of municipalityLinks ?? []) {
      if (link.url.trim()) {
        map.set(link.taskId, normalizeUrl(link.url));
      }
    }
    return map;
  }, [municipalityLinks]);

  if (!open) return null;

  const filteredTasks = (tasks ?? []).filter((task) => {
    if (filterStatuses.length > 0) {
      const status = task.status?.trim() || "";
      if (!filterStatuses.includes(status)) return false;
    }
    if (filterSiteOrgs.length > 0) {
      if (!filterSiteOrgs.includes(siteOrganizationState(task))) return false;
    }
    return true;
  });

  const filterStatusLabel =
    filterStatuses.length === 0
      ? "הכל"
      : filterStatuses.length === 1
        ? filterStatuses[0]
        : `${filterStatuses.length} נבחרו`;

  const filterSiteOrgLabel =
    filterSiteOrgs.length === 0
      ? "הכל"
      : filterSiteOrgs.length === 1
        ? (SITE_ORG_OPTIONS.find((opt) => opt.state === filterSiteOrgs[0])?.label ?? "הכל")
        : `${filterSiteOrgs.length} נבחרו`;

  const filterSiteOrgBg =
    filterSiteOrgs.length === 1
      ? SITE_ORG_OPTIONS.find((opt) => opt.state === filterSiteOrgs[0])?.background
      : undefined;

  const toggleFilterStatus = (status: string) => {
    setFilterStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]
    );
  };

  const toggleFilterSiteOrg = (state: SiteOrgFilter) => {
    setFilterSiteOrgs((prev) =>
      prev.includes(state) ? prev.filter((s) => s !== state) : [...prev, state]
    );
  };

  const handleSelectStatus = async (taskId: Id<"notebookTasks">, status: string) => {
    const previousStatus = (tasks ?? []).find((t) => t._id === taskId)?.status;
    await updateStatus({ id: taskId, status });
    setOpenMenu(null);

    const leavingTraffic =
      previousStatus === TRAFFIC_DEPT_SIGNATURE_STATUS && status !== TRAFFIC_DEPT_SIGNATURE_STATUS;
    const enteringSignedProtocol =
      previousStatus !== SIGNED_PROTOCOL_STATUS && status === SIGNED_PROTOCOL_STATUS;

    if (leavingTraffic) {
      setSiteOrgUpdatePromptTaskId(taskId);
      if (enteringSignedProtocol) {
        setPendingSignedPlansAfterSiteOrg(taskId);
      }
    } else if (enteringSignedProtocol) {
      setSignedPlansPromptTaskId(taskId);
    }
  };

  const closeSiteOrgUpdatePrompt = () => {
    setSiteOrgUpdatePromptTaskId(null);
    if (pendingSignedPlansAfterSiteOrg) {
      setSignedPlansPromptTaskId(pendingSignedPlansAfterSiteOrg);
      setPendingSignedPlansAfterSiteOrg(null);
    }
  };

  const handleSelectSiteOrg = async (
    taskId: Id<"notebookTasks">,
    state: "required" | "inDrawing" | "none"
  ) => {
    await setSiteOrganizationBulk({ ids: [taskId], state });
    setOpenMenu(null);
  };

  const isFilterActive = filterStatuses.length > 0 || filterSiteOrgs.length > 0;

  const pillClass =
    "relative inline-flex items-center justify-center rounded-2xl border-2 border-black px-3 py-1.5 text-sm font-medium text-black text-center leading-snug hover:bg-black/5 transition-colors";

  return (
    <>
      <section
        className="fixed z-20 overflow-hidden flex flex-col"
        style={{
          top: "10.5rem",
          bottom: "1rem",
          left: "calc(6rem + 1.5rem)",
          right: "calc(2 * min(30vw, 380px) + 3.5rem)",
        }}
        aria-label="ביקורת פרויקטים"
        dir="rtl"
      >
        <div className="relative mb-3 flex flex-row items-center justify-center shrink-0 px-1">
          <div className="relative flex flex-row items-center gap-2" dir="rtl">
            <h2 className="text-3xl font-semibold text-black text-center">ביקורת</h2>
            <button
              type="button"
              onClick={() => {
                setFilterOpen((prev) => !prev);
                setFilterDropdown(null);
              }}
              className={`w-9 h-9 rounded-full border-2 border-black flex items-center justify-center transition-colors ${
                filterOpen || isFilterActive
                  ? "bg-black text-white hover:bg-black/90"
                  : "bg-transparent text-black hover:bg-black/5"
              }`}
              aria-label="סינון"
              title="סינון"
              aria-expanded={filterOpen}
            >
              <ListFilter className="size-4" aria-hidden={true} />
            </button>

            {filterOpen && (
              <div
                ref={filterPopupRef}
                className="absolute top-full mt-2 z-50 min-w-[17rem] rounded-2xl border-2 border-black bg-white p-3 shadow-lg flex flex-col gap-3"
                style={{ left: 0 }}
                role="dialog"
                aria-label="סינון ביקורת"
                dir="rtl"
              >
                <div className="flex flex-row items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-black shrink-0">סטטוס</span>
                  <div className="relative flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        setFilterDropdown((prev) => (prev === "status" ? null : "status"))
                      }
                      className="w-full rounded-2xl border-2 border-black bg-transparent px-3 py-1.5 text-sm text-black text-center hover:bg-black/5"
                      aria-expanded={filterDropdown === "status"}
                      aria-haspopup="listbox"
                    >
                      {filterStatusLabel}
                    </button>
                    {filterDropdown === "status" && (
                      <div
                        className="absolute top-full right-0 left-0 z-50 mt-1 max-h-48 overflow-y-auto rounded-2xl border-2 border-black bg-white shadow-lg py-1"
                        role="listbox"
                        aria-multiselectable="true"
                        aria-label="סינון לפי סטטוס"
                      >
                        <button
                          type="button"
                          role="option"
                          aria-selected={filterStatuses.length === 0}
                          onClick={() => setFilterStatuses([])}
                          className="w-full flex flex-row items-center justify-between gap-2 px-3 py-2 text-sm text-black hover:bg-black/5"
                        >
                          <span>הכל</span>
                          {filterStatuses.length === 0 && <span aria-hidden={true}>✓</span>}
                        </button>
                        {STATUS_OPTIONS.map((opt) => {
                          const selected = filterStatuses.includes(opt);
                          return (
                            <button
                              key={opt}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => toggleFilterStatus(opt)}
                              className="w-full flex flex-row items-center justify-between gap-2 px-3 py-2 text-sm text-black hover:bg-black/5 whitespace-nowrap"
                            >
                              <span>{opt}</span>
                              {selected && <span aria-hidden={true}>✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-row items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-black shrink-0">ארגון אתר</span>
                  <div className="relative flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        setFilterDropdown((prev) => (prev === "siteOrg" ? null : "siteOrg"))
                      }
                      className="w-full rounded-2xl border-2 border-black px-3 py-1.5 text-sm text-black text-center hover:opacity-90"
                      style={
                        filterSiteOrgBg
                          ? { backgroundColor: filterSiteOrgBg }
                          : { backgroundColor: "transparent" }
                      }
                      aria-expanded={filterDropdown === "siteOrg"}
                      aria-haspopup="listbox"
                    >
                      {filterSiteOrgLabel}
                    </button>
                    {filterDropdown === "siteOrg" && (
                      <div
                        className="absolute top-full right-0 left-0 z-50 mt-1 rounded-2xl border-2 border-black bg-white shadow-lg py-1 overflow-hidden"
                        role="listbox"
                        aria-multiselectable="true"
                        aria-label="סינון לפי ארגון אתר"
                      >
                        <button
                          type="button"
                          role="option"
                          aria-selected={filterSiteOrgs.length === 0}
                          onClick={() => setFilterSiteOrgs([])}
                          className="w-full flex flex-row items-center justify-between gap-2 px-3 py-2 text-sm text-black hover:bg-black/5"
                        >
                          <span>הכל</span>
                          {filterSiteOrgs.length === 0 && <span aria-hidden={true}>✓</span>}
                        </button>
                        {SITE_ORG_OPTIONS.map((opt) => {
                          const selected = filterSiteOrgs.includes(opt.state);
                          return (
                            <button
                              key={opt.state}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => toggleFilterSiteOrg(opt.state)}
                              className="w-full flex flex-row items-center justify-between gap-2 px-3 py-2 text-sm text-black hover:opacity-90 whitespace-nowrap"
                              style={
                                opt.background ? { backgroundColor: opt.background } : undefined
                              }
                            >
                              <span>{opt.label}</span>
                              {selected && <span aria-hidden={true}>✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute left-1 text-black/70 hover:text-black text-sm"
            aria-label="סגור ביקורת"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-1">
          {isAuthLoading || needsSignIn || timedOut ? (
            <AuthGateMessage signedOutMessage="יש להתחבר כדי לראות ביקורת" />
          ) : tasks === undefined ? (
            <p className="text-sm text-black/50 text-center py-6">טוען...</p>
          ) : tasks.length === 0 ? (
            <p className="text-sm text-black/50 text-center py-6">אין פרויקטים עדיין</p>
          ) : filteredTasks.length === 0 ? (
            <p className="text-sm text-black/50 text-center py-6">אין פרויקטים התואמים לסינון</p>
          ) : (
            <table className="border-collapse text-base text-black" dir="rtl">
              <thead>
                <tr className="text-right">
                  <th className="font-semibold pb-2 pe-1 align-bottom">פרויקט</th>
                  <th className="font-semibold pb-2 pe-1 align-bottom text-center">סטטוס</th>
                  <th className="font-semibold pb-2 align-bottom text-center">ארגון אתר</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map((task) => {
                  const statusLabel = task.status?.trim() || "ללא סטטוס";
                  const siteLabel = siteOrganizationLabel(task);
                  const siteBg = siteOrganizationBackground(task);
                  const pendingBlink = siteOrgPendingClass(task);
                  const statusMenuOpen =
                    openMenu?.taskId === task._id && openMenu.kind === "status";
                  const siteMenuOpen = openMenu?.taskId === task._id && openMenu.kind === "siteOrg";
                  const municipalityUrl = municipalityUrlByTaskId.get(task._id);

                  return (
                    <tr key={task._id} className="align-middle">
                      <td className="py-1.5 pe-1 whitespace-nowrap">
                        <div className="inline-flex flex-row items-center gap-1.5" dir="rtl">
                          <button
                            type="button"
                            onClick={() => requestOpenTask(task._id)}
                            className="text-right font-bold text-base text-black hover:underline"
                          >
                            *{task.name}
                          </button>
                          {task.signedPlansDownloadReminder === true && (
                            <button
                              type="button"
                              onClick={() =>
                                void clearSignedPlansDownloadReminder({ id: task._id })
                              }
                              className="rounded-md p-0.5 hover:bg-black/10 signed-plans-download-blink"
                              title="תוכניות חתומות להורדה – לחצו לביטול אחרי ההורדה"
                              aria-label={`הזכר להוריד תוכניות חתומות עבור ${task.name}. לחצו לביטול`}
                            >
                              <Download
                                className="size-5 text-blue-700 stroke-[2.5]"
                                aria-hidden={true}
                              />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-1.5 pe-1 relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenu(
                              statusMenuOpen ? null : { taskId: task._id, kind: "status" }
                            )
                          }
                          className={pillClass}
                          aria-expanded={statusMenuOpen}
                          aria-haspopup="listbox"
                        >
                          <span className="invisible whitespace-nowrap" aria-hidden={true}>
                            {LONGEST_STATUS_LABEL}
                          </span>
                          <span className="absolute inset-0 flex items-center justify-center px-3">
                            {statusLabel}
                          </span>
                        </button>
                        {statusMenuOpen && (
                          <div
                            ref={menuRef}
                            className="absolute top-full right-0 z-50 mt-1 max-h-56 overflow-y-auto rounded-2xl border-2 border-black bg-white shadow-lg py-1"
                            role="listbox"
                            aria-label="בחירת סטטוס"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                role="option"
                                aria-selected={task.status === opt}
                                onClick={() => void handleSelectStatus(task._id, opt)}
                                className="w-full text-center px-3 py-2 text-sm text-black hover:bg-black/5 whitespace-nowrap"
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-1.5 relative">
                        <div className="flex flex-row items-center gap-1" dir="rtl">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenu(
                                siteMenuOpen ? null : { taskId: task._id, kind: "siteOrg" }
                              )
                            }
                            className={`${pillClass} ${pendingBlink}`}
                            style={
                              siteBg && !pendingBlink ? { backgroundColor: siteBg } : undefined
                            }
                            aria-expanded={siteMenuOpen}
                            aria-haspopup="listbox"
                          >
                            <span className="invisible whitespace-nowrap" aria-hidden={true}>
                              {LONGEST_SITE_ORG_LABEL}
                            </span>
                            <span className="absolute inset-0 flex items-center justify-center px-3">
                              {siteLabel}
                            </span>
                          </button>
                          {municipalityUrl ? (
                            <button
                              type="button"
                              onClick={() => openLinkInBackground(municipalityUrl)}
                              className="w-9 h-9 shrink-0 rounded-lg border-2 border-black bg-transparent text-black flex items-center justify-center hover:bg-black/5 transition-colors"
                              aria-label={`עירייה: ${municipalityUrl}`}
                              title="עירייה"
                            >
                              <Building2 className="size-4" aria-hidden={true} />
                            </button>
                          ) : (
                            <span className="w-9 h-9 shrink-0" aria-hidden={true} />
                          )}
                          {siteMenuOpen && (
                            <div
                              ref={menuRef}
                              className="absolute top-full right-0 z-50 mt-1 rounded-2xl border-2 border-black bg-white shadow-lg py-1"
                              role="listbox"
                              aria-label="בחירת מצב ארגון אתר"
                            >
                              {SITE_ORG_OPTIONS.map((opt) => (
                                <button
                                  key={opt.state}
                                  type="button"
                                  role="option"
                                  aria-selected={siteLabel === opt.label}
                                  onClick={() => void handleSelectSiteOrg(task._id, opt.state)}
                                  className="w-full text-center px-3 py-2 text-sm text-black hover:opacity-90 whitespace-nowrap"
                                  style={
                                    opt.background ? { backgroundColor: opt.background } : undefined
                                  }
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {siteOrgUpdatePromptTaskId && (
        <SiteOrgUpdatePrompt
          taskId={siteOrgUpdatePromptTaskId}
          onClose={closeSiteOrgUpdatePrompt}
        />
      )}

      {signedPlansPromptTaskId && (
        <SignedPlansDownloadPrompt
          taskId={signedPlansPromptTaskId}
          onClose={() => setSignedPlansPromptTaskId(null)}
        />
      )}
    </>
  );
}
