"use client";

import { useMutation, useQuery } from "convex/react";
import {
  Building2,
  Download,
  Globe,
  Mail,
  MapPinned,
  Pencil,
  Phone,
  QrCode,
  TriangleAlert,
  User,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { type MouseEvent, useEffect, useMemo, useState } from "react";
import { AuthGateMessage, useAuthGate } from "@/components/AuthGateMessage";
import { CopyEmailButton } from "@/components/CopyEmailButton";
import { useNotebookFocus } from "@/components/NotebookFocusContext";
import { OpenTasksReminder } from "@/components/OpenTasksReminder";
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

const cream = "#FFFDF7";
const filledIconClass = "size-4 shrink-0 text-black fill-black stroke-black";
const phoneIconClass = "size-4 shrink-0 text-green-600 fill-green-600 stroke-green-600";
const mailIconClass = "size-4 shrink-0 text-black stroke-black fill-none";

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

const SIGNATURE_ROUND_COLOR = "#7C3AED"; // סגול – לכל סבבי החתימות

const STATUS_COLORS: Record<string, string> = {
  בשרטוט: "#2563EB", // כחול
  "ממתין לאישור לקוח": "#EA580C", // כתום
  "ממתין לוועדה": "#16A34A", // ירוק
  "סבב חתימות-אגף תנועה": SIGNATURE_ROUND_COLOR,
  "סבב חתימות-משטרה": SIGNATURE_ROUND_COLOR,
  "סבב חתימות-אופיר כהן": SIGNATURE_ROUND_COLOR,
  "פרוטוקול חתום": "#CA8A04", // צהוב-זהב
  "לשבת עם שירן": "#6B7280", // אפור
  "ממתין לארגון אתר": "#DC2626", // אדום
};

function getStatusColor(status?: string): string | null {
  if (!status) return null;
  return STATUS_COLORS[status] ?? null;
}

const LINK_CATEGORIES = ["עירייה", "GIS", "גוגל מפות"] as const;
type LinkCategory = (typeof LINK_CATEGORIES)[number];

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/** מפצל טקסט משימה לתתי־משימות לפי .. */
function splitSubtasks(text: string): string[] {
  return text
    .split("..")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

type TaskItem = {
  _id: Id<"notebookTasks">;
  name: string;
  description: string;
  status?: string;
  needsSiteOrganization?: boolean;
  siteOrganizationInDrawing?: boolean;
  siteOrganizationUpdatePending?: boolean;
  signedPlansDownloadReminder?: boolean;
  projectId?: Id<"projects">;
};

const SITE_ORG_REQUIRED_BG = "#FCBAAC";
const SITE_ORG_IN_DRAWING_BG = "#FEF9C3";

function getSiteOrganizationBackground(task: {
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

export function HomeSidePanel() {
  const { isLoading: isAuthLoading, needsSignIn, timedOut, isAuthenticated } = useAuthGate();
  const { focusTaskId, clearFocus } = useNotebookFocus();
  const tasks = useQuery(api.notebookTasks.listForUser, isAuthenticated ? {} : "skip");
  const openEntryTaskIds = useQuery(
    api.notebookTaskEntries.taskIdsWithOpenEntries,
    isAuthenticated ? {} : "skip"
  );
  const projectsWithOpenTasks = useQuery(
    api.notebookTaskEntries.listProjectsWithTasks,
    isAuthenticated ? {} : "skip"
  );
  const addTask = useMutation(api.notebookTasks.add);
  const updateTask = useMutation(api.notebookTasks.update);
  const removeTask = useMutation(api.notebookTasks.remove);
  const updateDescription = useMutation(api.notebookTasks.updateDescription);
  const updateStatus = useMutation(api.notebookTasks.updateStatus);
  const setNeedsSiteOrganization = useMutation(api.notebookTasks.setNeedsSiteOrganization);
  const setSiteOrganizationBulk = useMutation(api.notebookTasks.setSiteOrganizationBulk);
  const clearSignedPlansDownloadReminder = useMutation(
    api.notebookTasks.clearSignedPlansDownloadReminder
  );
  const addTaskEntry = useMutation(api.notebookTaskEntries.add);
  const updateTaskEntry = useMutation(api.notebookTaskEntries.update);
  const setEntryCompleted = useMutation(api.notebookTaskEntries.setCompleted);
  const setSubtaskCompleted = useMutation(api.notebookTaskEntries.setSubtaskCompleted);
  const removeTaskEntry = useMutation(api.notebookTaskEntries.remove);
  const addTaskLink = useMutation(api.notebookTaskLinks.add);
  const updateTaskLink = useMutation(api.notebookTaskLinks.update);
  const removeTaskLink = useMutation(api.notebookTaskLinks.remove);
  const addTaskContact = useMutation(api.notebookTaskContacts.add);
  const updateTaskContact = useMutation(api.notebookTaskContacts.update);
  const removeTaskContact = useMutation(api.notebookTaskContacts.remove);

  const [popupOpen, setPopupOpen] = useState(false);
  const [taskName, setTaskName] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [siteOrgPromptTaskId, setSiteOrgPromptTaskId] = useState<Id<"notebookTasks"> | null>(null);
  const [savingSiteOrg, setSavingSiteOrg] = useState(false);
  const [siteOrgUpdatePromptTaskId, setSiteOrgUpdatePromptTaskId] =
    useState<Id<"notebookTasks"> | null>(null);
  const [signedPlansPromptTaskId, setSignedPlansPromptTaskId] =
    useState<Id<"notebookTasks"> | null>(null);
  const [pendingSignedPlansAfterSiteOrg, setPendingSignedPlansAfterSiteOrg] =
    useState<Id<"notebookTasks"> | null>(null);
  const [isListEditMode, setIsListEditMode] = useState(false);
  const [selectedListIds, setSelectedListIds] = useState<Id<"notebookTasks">[]>([]);
  const [editingListTaskId, setEditingListTaskId] = useState<Id<"notebookTasks"> | null>(null);
  const [listEditName, setListEditName] = useState("");
  const [listEditDescription, setListEditDescription] = useState("");
  const [listEditNeedsSiteOrg, setListEditNeedsSiteOrg] = useState(false);
  const [savingListEdit, setSavingListEdit] = useState(false);

  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [editDraft, setEditDraft] = useState("");
  const [editNeedsSiteOrg, setEditNeedsSiteOrg] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [isAddingEntry, setIsAddingEntry] = useState(false);
  const [entryDraft, setEntryDraft] = useState("");
  const [savingEntry, setSavingEntry] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<Id<"notebookTaskEntries"> | null>(null);
  const [editingEntryDraft, setEditingEntryDraft] = useState("");
  const [savingEntryEdit, setSavingEntryEdit] = useState(false);

  const [isAddingLink, setIsAddingLink] = useState(false);
  const [editingLinkId, setEditingLinkId] = useState<Id<"notebookTaskLinks"> | null>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkCategory, setLinkCategory] = useState<LinkCategory | null>(null);
  const [savingLink, setSavingLink] = useState(false);
  const [contactsOpen, setContactsOpen] = useState(false);
  const [isAddingContact, setIsAddingContact] = useState(false);
  const [isContactEditMode, setIsContactEditMode] = useState(false);
  const [selectedContactIds, setSelectedContactIds] = useState<Id<"notebookTaskContacts">[]>([]);
  const [editingContactId, setEditingContactId] = useState<Id<"notebookTaskContacts"> | null>(null);
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [savingContact, setSavingContact] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [notebookUrl, setNotebookUrl] = useState("");
  const [qrSource, setQrSource] = useState<"env" | "tunnel" | "lan" | "local" | null>(null);
  const [qrLoading, setQrLoading] = useState(false);

  const openEntryTaskIdSet = useMemo(() => new Set(openEntryTaskIds ?? []), [openEntryTaskIds]);

  useEffect(() => {
    if (!qrOpen) return;

    let cancelled = false;
    const fallbackUrl = `${window.location.origin}/?notebook=1`;

    // מציגים מיד ברקוד בסיסי, ואז משדרגים לכתובת מנהרה/רשת אם יש
    setNotebookUrl(fallbackUrl);
    setQrSource(
      fallbackUrl.includes("localhost") || fallbackUrl.includes("127.0.0.1") ? "local" : "lan"
    );
    setQrLoading(true);

    const isPhoneReachable = (origin: string) => {
      try {
        const host = new URL(origin).hostname;
        return host !== "localhost" && host !== "127.0.0.1" && host !== "::1";
      } catch {
        return false;
      }
    };

    const buildNotebookUrl = async () => {
      try {
        // תמיד שואלים את השרת — הוא מעדיף מנהרה/LAN ולא localhost מ-.env
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 4000);
        const res = await fetch("/api/dev-lan", { signal: controller.signal });
        window.clearTimeout(timeoutId);

        if (res.ok) {
          const data = (await res.json()) as {
            origin?: string;
            source?: "env" | "tunnel" | "lan";
          };
          if (data.origin && isPhoneReachable(data.origin) && !cancelled) {
            setNotebookUrl(`${data.origin}/?notebook=1`);
            setQrSource(data.source ?? "lan");
            return;
          }
        }

        const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
        if (configured && isPhoneReachable(configured) && !cancelled) {
          setNotebookUrl(`${configured}/?notebook=1`);
          setQrSource("env");
        }
      } catch {
        // נשארים עם ה-fallback שכבר הוצג
      } finally {
        if (!cancelled) setQrLoading(false);
      }
    };

    void buildNotebookUrl();
    return () => {
      cancelled = true;
    };
  }, [qrOpen]);

  const taskEntries = useQuery(
    api.notebookTaskEntries.listByTask,
    selectedTask ? { notebookTaskId: selectedTask._id } : "skip"
  );
  const taskLinks = useQuery(
    api.notebookTaskLinks.listByTask,
    selectedTask ? { notebookTaskId: selectedTask._id } : "skip"
  );
  const taskContacts = useQuery(
    api.notebookTaskContacts.listByTask,
    contactsOpen && selectedTask ? { notebookTaskId: selectedTask._id } : "skip"
  );

  const [statusMenu, setStatusMenu] = useState<{
    taskId: Id<"notebookTasks">;
    left: number;
    top?: number;
    bottom?: number;
  } | null>(null);

  const [hoveredTask, setHoveredTask] = useState<{
    task: TaskItem;
    top: number;
  } | null>(null);

  const [statusesOverviewOpen, setStatusesOverviewOpen] = useState(false);
  // הדגשת חלונית הסטטוסים (שאר הדף מוחשך) אחרי "בדיקה" בתזכורת
  const [statusesSpotlight, setStatusesSpotlight] = useState(false);
  const [statusesTab, setStatusesTab] = useState<"all" | "tasks" | "siteOrg">("all");
  const [openedFromStatuses, setOpenedFromStatuses] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // סנכרון משימה נבחרת אחרי עדכון מהשרת
  useEffect(() => {
    if (!selectedTask || !tasks) return;
    const fresh = tasks.find((t) => t._id === selectedTask._id);
    if (!fresh) {
      setSelectedTask(null);
      return;
    }
    if (
      fresh.description !== selectedTask.description ||
      fresh.status !== selectedTask.status ||
      fresh.name !== selectedTask.name ||
      fresh.projectId !== selectedTask.projectId ||
      fresh.needsSiteOrganization !== selectedTask.needsSiteOrganization ||
      fresh.siteOrganizationInDrawing !== selectedTask.siteOrganizationInDrawing ||
      fresh.siteOrganizationUpdatePending !== selectedTask.siteOrganizationUpdatePending ||
      fresh.signedPlansDownloadReminder !== selectedTask.signedPlansDownloadReminder
    ) {
      setSelectedTask(fresh);
    }
  }, [tasks, selectedTask]);

  useEffect(() => {
    if (!isAuthenticated) {
      setSelectedTask(null);
      setSiteOrgPromptTaskId(null);
      setSiteOrgUpdatePromptTaskId(null);
      setSignedPlansPromptTaskId(null);
      setPendingSignedPlansAfterSiteOrg(null);
      setPopupOpen(false);
      setStatusesOverviewOpen(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!statusesOverviewOpen) {
      setStatusesSpotlight(false);
    }
  }, [statusesOverviewOpen]);

  useEffect(() => {
    if (!statusesSpotlight) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setStatusesOverviewOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [statusesSpotlight]);

  const handleOpenPopup = () => {
    setSelectedTask(null);
    setStatusMenu(null);
    setStatusesOverviewOpen(false);
    setIsListEditMode(false);
    setSelectedListIds([]);
    setEditingListTaskId(null);
    setIsEditingDescription(false);
    setTaskName("");
    setTaskDescription("");
    setPopupOpen(true);
  };

  const handleToggleStatusesOverview = () => {
    setPopupOpen(false);
    setSelectedTask(null);
    setStatusMenu(null);
    setHoveredTask(null);
    setIsListEditMode(false);
    setSelectedListIds([]);
    setEditingListTaskId(null);
    setStatusesOverviewOpen((prev) => {
      const next = !prev;
      if (next) setStatusesTab("all");
      return next;
    });
  };

  const handleCheckFromReminder = () => {
    setSelectedTask(null);
    setStatusMenu(null);
    setHoveredTask(null);
    setIsListEditMode(false);
    setSelectedListIds([]);
    // מנקים חיפוש כדי שהטבלה תתאים למספרים שהוצגו בתזכורת
    setSearchQuery("");
    setStatusesTab("all");
    setStatusesSpotlight(true);
    setStatusesOverviewOpen(true);
  };

  const isReminderSuspended =
    statusesSpotlight ||
    popupOpen ||
    qrOpen ||
    isEditingDescription ||
    isAddingEntry ||
    isAddingLink ||
    isAddingContact ||
    siteOrgPromptTaskId !== null ||
    siteOrgUpdatePromptTaskId !== null ||
    signedPlansPromptTaskId !== null ||
    editingListTaskId !== null ||
    editingEntryId !== null ||
    editingLinkId !== null ||
    editingContactId !== null;

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredTasks = (tasks ?? []).filter((t) => {
    if (!normalizedSearch) return true;
    return (
      t.name.toLowerCase().includes(normalizedSearch) ||
      t.description.toLowerCase().includes(normalizedSearch)
    );
  });

  const tasksByStatus = STATUS_OPTIONS.map((status) => ({
    status,
    color: getStatusColor(status),
    tasks: filteredTasks.filter((t) => t.status === status),
  })).filter((group) => group.tasks.length > 0);

  const tasksWithoutStatus = filteredTasks.filter((t) => !t.status);

  const siteOrgRequiredTasks = filteredTasks.filter((t) => t.needsSiteOrganization === true);
  const siteOrgInDrawingTasks = filteredTasks.filter(
    (t) => t.siteOrganizationInDrawing === true && t.needsSiteOrganization !== true
  );

  const handleClosePopup = () => {
    setPopupOpen(false);
    setTaskName("");
    setTaskDescription("");
  };

  const handleSave = async () => {
    const trimmedName = taskName.trim();
    const trimmedDescription = taskDescription.trim();
    if (!trimmedName || !trimmedDescription) return;

    setSaving(true);
    try {
      await addTask({ name: trimmedName, description: trimmedDescription });
      handleClosePopup();
    } finally {
      setSaving(false);
    }
  };

  const handleSiteOrgAnswer = async (needsSiteOrg: boolean) => {
    if (!siteOrgPromptTaskId) return;

    if (!needsSiteOrg) {
      setSiteOrgPromptTaskId(null);
      return;
    }

    const promptTaskId = siteOrgPromptTaskId;
    setSavingSiteOrg(true);
    try {
      await setNeedsSiteOrganization({
        id: promptTaskId,
        needsSiteOrganization: true,
      });
      setSelectedTask((prev) =>
        prev?._id === promptTaskId
          ? { ...prev, needsSiteOrganization: true, siteOrganizationInDrawing: false }
          : prev
      );
      setSiteOrgPromptTaskId(null);
    } catch {
      // משאירים את החלונית פתוחה לניסיון חוזר
    } finally {
      setSavingSiteOrg(false);
    }
  };

  const handleSelectTask = (task: TaskItem, options?: { fromStatuses?: boolean }) => {
    setPopupOpen(false);
    setStatusesOverviewOpen(false);
    setOpenedFromStatuses(options?.fromStatuses === true);
    setHoveredTask(null);
    setStatusMenu(null);
    setIsListEditMode(false);
    setSelectedListIds([]);
    setEditingListTaskId(null);
    setIsEditingDescription(false);
    setEditDraft("");
    setIsAddingEntry(false);
    setEntryDraft("");
    setEditingEntryId(null);
    setEditingEntryDraft("");
    setIsAddingLink(false);
    setEditingLinkId(null);
    setLinkUrl("");
    setLinkCategory(null);
    setContactsOpen(false);
    setIsAddingContact(false);
    setEditingContactId(null);
    setContactName("");
    setContactPhone("");
    setContactEmail("");
    setSelectedTask(task);
  };

  // פתיחה מחלונית הסרגל העליון
  useEffect(() => {
    if (!focusTaskId || !tasks) return;
    const task = tasks.find((t) => t._id === focusTaskId);
    if (task) {
      handleSelectTask(task);
    }
    clearFocus();
  }, [focusTaskId, tasks, clearFocus]);

  const handleStartEdit = () => {
    if (!selectedTask) return;
    setEditDraft(selectedTask.description);
    setEditNeedsSiteOrg(selectedTask.needsSiteOrganization === true);
    setIsEditingDescription(true);
  };

  const handleCancelEdit = () => {
    setIsEditingDescription(false);
    setEditDraft("");
    setEditNeedsSiteOrg(false);
  };

  const handleSaveEdit = async () => {
    if (!selectedTask) return;
    const trimmed = editDraft.trim();
    if (!trimmed) return;

    const previousNeedsSiteOrg = selectedTask.needsSiteOrganization === true;

    setSavingEdit(true);
    try {
      await updateDescription({
        id: selectedTask._id,
        description: trimmed,
      });
      if (editNeedsSiteOrg !== previousNeedsSiteOrg) {
        await setNeedsSiteOrganization({
          id: selectedTask._id,
          needsSiteOrganization: editNeedsSiteOrg,
        });
      }
      setSelectedTask({
        ...selectedTask,
        description: trimmed,
        needsSiteOrganization: editNeedsSiteOrg,
        siteOrganizationInDrawing: editNeedsSiteOrg
          ? false
          : selectedTask.siteOrganizationInDrawing,
      });
      setIsEditingDescription(false);
      setEditDraft("");
      setEditNeedsSiteOrg(false);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCloseSelected = () => {
    setSelectedTask(null);
    setOpenedFromStatuses(false);
    setIsEditingDescription(false);
    setEditDraft("");
    setEditNeedsSiteOrg(false);
    setIsAddingEntry(false);
    setEntryDraft("");
    setEditingEntryId(null);
    setEditingEntryDraft("");
    setIsAddingLink(false);
    setEditingLinkId(null);
    setLinkUrl("");
    setLinkCategory(null);
    setContactsOpen(false);
    setIsAddingContact(false);
    setIsContactEditMode(false);
    setSelectedContactIds([]);
    setEditingContactId(null);
    setContactName("");
    setContactPhone("");
    setContactEmail("");
  };

  const handleBackToStatuses = () => {
    handleCloseSelected();
    setStatusesOverviewOpen(true);
  };

  const resetContactForm = () => {
    setIsAddingContact(false);
    setEditingContactId(null);
    setContactName("");
    setContactPhone("");
    setContactEmail("");
  };

  const handleStartAddContact = () => {
    setIsContactEditMode(false);
    setSelectedContactIds([]);
    setEditingContactId(null);
    setIsAddingContact(true);
    setContactName("");
    setContactPhone("");
    setContactEmail("");
  };

  const handleToggleContactEditMode = () => {
    setIsAddingContact(false);
    resetContactForm();
    setIsContactEditMode((prev) => {
      if (prev) {
        setSelectedContactIds([]);
        return false;
      }
      return true;
    });
  };

  const handleToggleContactSelection = (contactId: Id<"notebookTaskContacts">) => {
    setSelectedContactIds((prev) =>
      prev.includes(contactId) ? prev.filter((id) => id !== contactId) : [...prev, contactId]
    );
  };

  const handleStartSelectedContactEdit = () => {
    if (selectedContactIds.length !== 1 || !taskContacts) return;
    const contact = taskContacts.find((c) => c._id === selectedContactIds[0]);
    if (!contact) return;
    setIsAddingContact(false);
    setEditingContactId(contact._id);
    setContactName(contact.name);
    setContactPhone(contact.phone);
    setContactEmail(contact.email);
  };

  const handleCancelAddContact = () => {
    resetContactForm();
  };

  const handleSaveContact = async () => {
    if (!selectedTask) return;
    const trimmedName = contactName.trim();
    if (!trimmedName) return;

    setSavingContact(true);
    try {
      if (editingContactId) {
        await updateTaskContact({
          id: editingContactId,
          name: trimmedName,
          phone: contactPhone.trim(),
          email: contactEmail.trim(),
        });
      } else {
        await addTaskContact({
          notebookTaskId: selectedTask._id,
          name: trimmedName,
          phone: contactPhone.trim(),
          email: contactEmail.trim(),
        });
      }
      resetContactForm();
      setSelectedContactIds([]);
      setIsContactEditMode(false);
    } finally {
      setSavingContact(false);
    }
  };

  const handleDeleteSelectedContacts = async () => {
    if (selectedContactIds.length === 0) return;
    const confirmMessage =
      selectedContactIds.length === 1
        ? "האם למחוק את איש הקשר?"
        : `האם למחוק ${selectedContactIds.length} אנשי קשר?`;
    if (!window.confirm(confirmMessage)) return;

    const idsToDelete = [...selectedContactIds];
    if (editingContactId && idsToDelete.includes(editingContactId)) {
      resetContactForm();
    }
    for (const id of idsToDelete) {
      await removeTaskContact({ id });
    }
    setSelectedContactIds([]);
    setIsContactEditMode(false);
  };

  const resetLinkForm = () => {
    setIsAddingLink(false);
    setEditingLinkId(null);
    setLinkUrl("");
    setLinkCategory(null);
  };

  const handleStartAddLink = () => {
    setContactsOpen(false);
    setIsAddingContact(false);
    setEditingLinkId(null);
    setIsAddingLink(true);
    setLinkUrl("");
    setLinkCategory(null);
  };

  const handleStartEditLink = (link: {
    _id: Id<"notebookTaskLinks">;
    url: string;
    category: LinkCategory;
  }) => {
    setContactsOpen(false);
    setIsAddingContact(false);
    setIsAddingLink(true);
    setEditingLinkId(link._id);
    setLinkUrl(link.url);
    setLinkCategory(link.category);
  };

  const handleCancelAddLink = () => {
    resetLinkForm();
  };

  const handleSaveLink = async () => {
    if (!selectedTask || !linkCategory) return;
    const normalized = normalizeUrl(linkUrl);
    if (!normalized) return;

    setSavingLink(true);
    try {
      if (editingLinkId) {
        await updateTaskLink({
          id: editingLinkId,
          url: normalized,
          category: linkCategory,
        });
      } else {
        await addTaskLink({
          notebookTaskId: selectedTask._id,
          url: normalized,
          category: linkCategory,
        });
      }
      resetLinkForm();
    } finally {
      setSavingLink(false);
    }
  };

  const handleDeleteLink = async (id: Id<"notebookTaskLinks">) => {
    if (!window.confirm("האם למחוק את הקובץ המצורף?")) return;
    if (editingLinkId === id) {
      resetLinkForm();
    }
    await removeTaskLink({ id });
  };

  const handleStartAddEntry = () => {
    setIsEditingDescription(false);
    setEditingEntryId(null);
    setEditingEntryDraft("");
    resetLinkForm();
    setEntryDraft("");
    setIsAddingEntry(true);
  };

  const handleCancelAddEntry = () => {
    setIsAddingEntry(false);
    setEntryDraft("");
  };

  const handleSaveEntry = async () => {
    if (!selectedTask) return;
    const trimmed = entryDraft.trim();
    if (!trimmed) return;

    setSavingEntry(true);
    try {
      await addTaskEntry({
        notebookTaskId: selectedTask._id,
        text: trimmed,
      });
      setIsAddingEntry(false);
      setEntryDraft("");
      // שואלים רק אם עדיין לא סומן שיש צורך בארגון אתר
      const liveTask = tasks?.find((t) => t._id === selectedTask._id);
      const needsSiteOrg = liveTask?.needsSiteOrganization ?? selectedTask.needsSiteOrganization;
      if (!needsSiteOrg) {
        setSiteOrgPromptTaskId(selectedTask._id);
      }
    } finally {
      setSavingEntry(false);
    }
  };

  const handleStartEditEntry = (entryId: Id<"notebookTaskEntries">, text: string) => {
    setIsAddingEntry(false);
    setIsEditingDescription(false);
    setEditingEntryId(entryId);
    setEditingEntryDraft(text);
  };

  const handleCancelEditEntry = () => {
    setEditingEntryId(null);
    setEditingEntryDraft("");
  };

  const handleSaveEditEntry = async () => {
    if (!editingEntryId) return;
    const trimmed = editingEntryDraft.trim();
    if (!trimmed) return;

    setSavingEntryEdit(true);
    try {
      await updateTaskEntry({ id: editingEntryId, text: trimmed });
      setEditingEntryId(null);
      setEditingEntryDraft("");
    } finally {
      setSavingEntryEdit(false);
    }
  };

  const handleDeleteEntry = async (entryId: Id<"notebookTaskEntries">) => {
    if (!window.confirm("האם למחוק את המשימה?")) return;
    if (editingEntryId === entryId) {
      setEditingEntryId(null);
      setEditingEntryDraft("");
    }
    await removeTaskEntry({ id: entryId });
  };

  const handleToggleEntryCompleted = async (
    entryId: Id<"notebookTaskEntries">,
    completed: boolean
  ) => {
    await setEntryCompleted({ id: entryId, completed });
  };

  const handleToggleSubtask = async (
    entryId: Id<"notebookTaskEntries">,
    index: number,
    currentlyCompleted: boolean
  ) => {
    await setSubtaskCompleted({
      id: entryId,
      index,
      completed: !currentlyCompleted,
    });
  };

  const handleToggleStatusMenu = (
    e: MouseEvent<HTMLButtonElement>,
    taskId: Id<"notebookTasks">
  ) => {
    e.stopPropagation();
    setHoveredTask(null);
    if (statusMenu?.taskId === taskId) {
      setStatusMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuEstimatedHeight = STATUS_OPTIONS.length * 40 + 16;
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const openAbove = spaceBelow < menuEstimatedHeight;

    setStatusMenu({
      taskId,
      left: rect.left,
      ...(openAbove ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    });
  };

  const handleSelectStatus = async (taskId: Id<"notebookTasks">, status: string) => {
    const previousStatus = (tasks ?? []).find((t) => t._id === taskId)?.status;
    await updateStatus({ id: taskId, status });
    setStatusMenu(null);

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

  const handleClearSignedPlansReminder = async (taskId: Id<"notebookTasks">) => {
    await clearSignedPlansDownloadReminder({ id: taskId });
    if (selectedTask?._id === taskId) {
      setSelectedTask({ ...selectedTask, signedPlansDownloadReminder: false });
    }
  };

  const closeSiteOrgUpdatePrompt = () => {
    setSiteOrgUpdatePromptTaskId(null);
    if (pendingSignedPlansAfterSiteOrg) {
      setSignedPlansPromptTaskId(pendingSignedPlansAfterSiteOrg);
      setPendingSignedPlansAfterSiteOrg(null);
    }
  };

  const handleToggleListEditMode = () => {
    setIsListEditMode((prev) => {
      if (prev) {
        setSelectedListIds([]);
        setEditingListTaskId(null);
        setListEditName("");
        setListEditDescription("");
        setListEditNeedsSiteOrg(false);
        return false;
      }
      setSelectedTask(null);
      setStatusesOverviewOpen(false);
      setStatusMenu(null);
      setHoveredTask(null);
      setSelectedListIds([]);
      return true;
    });
  };

  const handleToggleListSelection = (taskId: Id<"notebookTasks">) => {
    setSelectedListIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleStartSelectedEdit = () => {
    if (selectedListIds.length !== 1) return;
    const task = (tasks ?? []).find((t) => t._id === selectedListIds[0]);
    if (!task) return;
    setStatusMenu(null);
    setHoveredTask(null);
    setEditingListTaskId(task._id);
    setListEditName(task.name);
    setListEditDescription(task.description);
    setListEditNeedsSiteOrg(task.needsSiteOrganization === true);
  };

  const handleCancelListEdit = () => {
    setEditingListTaskId(null);
    setListEditName("");
    setListEditDescription("");
    setListEditNeedsSiteOrg(false);
  };

  const handleSaveListEdit = async () => {
    if (!editingListTaskId) return;
    const trimmedName = listEditName.trim();
    const trimmedDescription = listEditDescription.trim();
    if (!trimmedName || !trimmedDescription) return;

    const existingTask = (tasks ?? []).find((t) => t._id === editingListTaskId);
    const previousNeedsSiteOrg = existingTask?.needsSiteOrganization === true;

    setSavingListEdit(true);
    try {
      await updateTask({
        id: editingListTaskId,
        name: trimmedName,
        description: trimmedDescription,
      });
      if (listEditNeedsSiteOrg !== previousNeedsSiteOrg) {
        await setNeedsSiteOrganization({
          id: editingListTaskId,
          needsSiteOrganization: listEditNeedsSiteOrg,
        });
      }
      if (selectedTask?._id === editingListTaskId) {
        setSelectedTask({
          ...selectedTask,
          name: trimmedName,
          description: trimmedDescription,
          needsSiteOrganization: listEditNeedsSiteOrg,
          siteOrganizationInDrawing: listEditNeedsSiteOrg
            ? false
            : selectedTask.siteOrganizationInDrawing,
        });
      }
      handleCancelListEdit();
      setSelectedListIds([]);
      setIsListEditMode(false);
    } finally {
      setSavingListEdit(false);
    }
  };

  const handleDeleteSelectedListTasks = async () => {
    if (selectedListIds.length === 0) return;
    const confirmMessage =
      selectedListIds.length === 1
        ? "האם למחוק את הפרויקט מהמחברת? כל המשימות, הקישורים ואנשי הקשר שלו יימחקו."
        : `האם למחוק ${selectedListIds.length} פרויקטים מהמחברת? כל המשימות, הקישורים ואנשי הקשר שלהם יימחקו.`;
    if (!window.confirm(confirmMessage)) return;

    const idsToDelete = [...selectedListIds];
    if (selectedTask && idsToDelete.includes(selectedTask._id)) {
      handleCloseSelected();
    }
    handleCancelListEdit();
    for (const id of idsToDelete) {
      await removeTask({ id });
    }
    setSelectedListIds([]);
    setIsListEditMode(false);
  };

  const handleSetSelectedSiteOrganization = async (state: "required" | "inDrawing") => {
    if (selectedListIds.length === 0) return;
    const ids = [...selectedListIds];
    await setSiteOrganizationBulk({ ids, state });
    if (selectedTask && ids.includes(selectedTask._id)) {
      setSelectedTask({
        ...selectedTask,
        needsSiteOrganization: state === "required",
        siteOrganizationInDrawing: state === "inDrawing",
        siteOrganizationUpdatePending:
          state === "inDrawing" ? false : selectedTask.siteOrganizationUpdatePending,
      });
    }
  };

  return (
    <>
      <aside
        className="fixed z-20 flex flex-col overflow-hidden rounded-2xl border-2 border-black p-3 max-md:inset-x-3 max-md:top-14 max-md:bottom-3 max-md:w-auto max-md:min-w-0 max-md:max-w-none md:right-4 md:top-[10.5rem] md:bottom-4 md:w-[30vw] md:min-w-[220px] md:max-w-[380px] md:p-5"
        style={{ backgroundColor: cream }}
        aria-label="מחברת"
      >
        <div className="mb-4 flex flex-col gap-2 shrink-0">
          <div className="flex flex-row items-center justify-between gap-2" dir="rtl">
            <h2 className="text-xl font-semibold text-black">מחברת</h2>
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="hidden md:flex w-9 h-9 rounded-full border-2 border-black bg-transparent text-black items-center justify-center hover:bg-black/5 transition-colors shrink-0"
              aria-label="ברקוד לטלפון"
              title="ברקוד לטלפון"
            >
              <QrCode className="size-4" aria-hidden={true} />
            </button>
          </div>
          <div className="flex flex-row items-center gap-2 min-w-0" dir="rtl">
            <button
              type="button"
              onClick={handleToggleStatusesOverview}
              className={`rounded-2xl border-2 border-black text-sm font-medium px-3 py-2 md:py-1.5 transition-colors shrink-0 ${
                statusesOverviewOpen
                  ? "bg-black text-white"
                  : "bg-transparent text-black hover:bg-black/5"
              }`}
              aria-expanded={statusesOverviewOpen}
            >
              סטטוסים
            </button>
            <label className="sr-only" htmlFor="notebook-search">
              חיפוש פרויקט
            </label>
            <input
              id="notebook-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="חיפוש..."
              className="min-w-0 flex-1 rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-2.5 py-2 md:py-1.5 placeholder:text-black/50 focus:outline-none focus:ring-2 focus:ring-black/20"
              aria-label="חיפוש פרויקט במחברת"
              dir="rtl"
            />
            <button
              type="button"
              onClick={handleOpenPopup}
              className="h-11 min-w-11 md:w-9 md:h-9 rounded-full border-2 border-black bg-black text-white md:bg-transparent md:text-black text-2xl md:text-xl font-semibold leading-none flex items-center justify-center hover:bg-black/90 md:hover:bg-black/5 transition-colors shrink-0 px-3 md:px-0"
              aria-label="הוסף פרויקט"
              title="הוסף פרויקט"
            >
              +
            </button>
            <button
              type="button"
              onClick={handleToggleListEditMode}
              className={`w-11 h-11 md:w-9 md:h-9 rounded-full border-2 border-black flex items-center justify-center transition-colors shrink-0 ${
                isListEditMode
                  ? "bg-black text-white"
                  : "bg-transparent text-black hover:bg-black/5"
              }`}
              aria-label="עריכת רשימת פרויקטים"
              aria-pressed={isListEditMode}
              title="עריכה"
            >
              <Pencil className="size-4" aria-hidden={true} />
            </button>
          </div>

          {isListEditMode && selectedListIds.length > 0 && !editingListTaskId && (
            <div className="flex flex-row items-center justify-between gap-2 rounded-xl border border-black/20 bg-white/70 px-3 py-2">
              <span className="text-sm text-black/70 shrink-0">נבחרו {selectedListIds.length}</span>
              <div className="flex flex-row flex-wrap items-center justify-end gap-2">
                {selectedListIds.length === 1 && (
                  <button
                    type="button"
                    onClick={handleStartSelectedEdit}
                    className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
                  >
                    ערוך
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDeleteSelectedListTasks()}
                  className="rounded-2xl border-2 border-red-600 bg-transparent text-red-700 text-xs font-medium px-3 py-1 hover:bg-red-50"
                >
                  מחק
                </button>
                <button
                  type="button"
                  onClick={() => void handleSetSelectedSiteOrganization("required")}
                  className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
                  title="נדרש ארגון אתר"
                  style={{ backgroundColor: SITE_ORG_REQUIRED_BG }}
                >
                  א״א נדרש
                </button>
                <button
                  type="button"
                  onClick={() => void handleSetSelectedSiteOrganization("inDrawing")}
                  className="rounded-2xl border-2 border-black text-black text-xs font-medium px-3 py-1 hover:opacity-90"
                  title="ארגון אתר בשרטוט – תוכנית נשלחה, ממתינים לקבלה"
                  style={{ backgroundColor: SITE_ORG_IN_DRAWING_BG }}
                >
                  א״א בשרטוט
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-auto" dir="ltr">
          <div className="flex flex-col gap-2" dir="rtl">
            {isAuthLoading || needsSignIn || timedOut ? (
              <AuthGateMessage signedOutMessage="יש להתחבר כדי לראות את המחברת" />
            ) : tasks === undefined ? (
              <p className="text-black/60 text-sm text-center py-2">טוען...</p>
            ) : tasks.length === 0 ? (
              <p className="text-black/60 text-sm text-center py-2">אין משימות עדיין</p>
            ) : filteredTasks.length === 0 ? (
              <p className="text-black/60 text-sm text-center py-2">לא נמצאו תוצאות לחיפוש</p>
            ) : (
              filteredTasks.map((task) => {
                const isDetailSelected = selectedTask?._id === task._id;
                const statusColor = getStatusColor(task.status);
                const isChecked = selectedListIds.includes(task._id);
                const isEditing = editingListTaskId === task._id;
                const siteOrgBg = getSiteOrganizationBackground(task);
                const pendingBlink = siteOrgPendingClass(task);

                if (isEditing) {
                  return (
                    <div
                      key={task._id}
                      className="flex flex-col gap-2 rounded-xl border-2 border-black bg-white px-3 py-2"
                      dir="rtl"
                    >
                      <input
                        type="text"
                        value={listEditName}
                        onChange={(e) => setListEditName(e.target.value)}
                        className="w-full rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm font-semibold text-black focus:outline-none focus:ring-2 focus:ring-black/20"
                        aria-label="שם הפרויקט"
                      />
                      <textarea
                        value={listEditDescription}
                        onChange={(e) => setListEditDescription(e.target.value)}
                        rows={2}
                        className="w-full resize-y min-h-[2.5rem] rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black/20"
                        aria-label="תיאור הפרויקט"
                      />
                      <label className="inline-flex items-center gap-2 text-sm text-black cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={listEditNeedsSiteOrg}
                          onChange={(e) => setListEditNeedsSiteOrg(e.target.checked)}
                          className="size-4 accent-black"
                        />
                        יש צורך בארגון אתר
                      </label>
                      <div className="flex flex-row justify-end gap-2">
                        <button
                          type="button"
                          onClick={handleCancelListEdit}
                          className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
                        >
                          ביטול
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveListEdit()}
                          disabled={
                            savingListEdit || !listEditName.trim() || !listEditDescription.trim()
                          }
                          className="rounded-2xl border-2 border-black bg-black text-white text-xs font-medium px-3 py-1 hover:bg-black/90 disabled:opacity-60"
                        >
                          {savingListEdit ? "שומר..." : "שמור"}
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={task._id} className="flex flex-row items-center gap-2" dir="rtl">
                    {isListEditMode && (
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleListSelection(task._id)}
                        className="size-4 shrink-0 accent-black"
                        aria-label={`בחר ${task.name}`}
                      />
                    )}
                    <div className="relative flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (isListEditMode) {
                            handleToggleListSelection(task._id);
                            return;
                          }
                          handleSelectTask(task);
                        }}
                        onMouseEnter={(e) => {
                          if (statusMenu || isListEditMode) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHoveredTask({
                            task,
                            top: rect.top,
                          });
                        }}
                        onMouseLeave={() => setHoveredTask(null)}
                        className={`w-full rounded-xl border px-3 py-3 md:py-2 text-right transition-colors ${
                          isListEditMode && isChecked
                            ? "border-black"
                            : isDetailSelected
                              ? "border-black"
                              : "border-black/30 hover:opacity-90"
                        } ${
                          siteOrgBg
                            ? pendingBlink
                            : isListEditMode && isChecked
                              ? "bg-white"
                              : isDetailSelected
                                ? "bg-white"
                                : "bg-white/50 hover:bg-white/80"
                        }`}
                        style={
                          siteOrgBg && !pendingBlink ? { backgroundColor: siteOrgBg } : undefined
                        }
                        aria-label={
                          task.siteOrganizationUpdatePending
                            ? `משימה: ${task.name}, ממתין לשליחת עדכון לארגון אתר`
                            : task.needsSiteOrganization
                              ? `משימה: ${task.name}, נדרש ארגון אתר`
                              : task.siteOrganizationInDrawing
                                ? `משימה: ${task.name}, ארגון אתר בשרטוט`
                                : `משימה: ${task.name}`
                        }
                      >
                        <span className="text-black font-semibold text-base md:text-sm truncate block">
                          *{task.name}
                        </span>
                      </button>
                      {!isListEditMode &&
                        (openEntryTaskIdSet.has(task._id) ||
                          task.signedPlansDownloadReminder === true) && (
                          <div className="absolute top-0.5 left-0.5 z-10 flex flex-row items-center gap-0.5 drop-shadow-sm">
                            {openEntryTaskIdSet.has(task._id) && (
                              <span
                                className="pointer-events-none"
                                title="יש משימות פתוחות"
                                role="img"
                                aria-label="יש משימות פתוחות בפרויקט זה"
                              >
                                <TriangleAlert
                                  className="size-5 fill-amber-500 text-amber-800 stroke-[2.5]"
                                  aria-hidden={true}
                                />
                              </span>
                            )}
                            {task.signedPlansDownloadReminder === true && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleClearSignedPlansReminder(task._id);
                                }}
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
                        )}
                    </div>
                    {!isListEditMode && (
                      <button
                        type="button"
                        onClick={(e) => handleToggleStatusMenu(e, task._id)}
                        className="shrink-0 w-4 h-4 rounded-full border border-black/20 hover:opacity-80 transition-opacity"
                        style={{
                          backgroundColor: statusColor ?? "transparent",
                        }}
                        aria-label={
                          task.status
                            ? `סטטוס: ${task.status}. לחץ לשינוי`
                            : `בחר סטטוס למשימה ${task.name}`
                        }
                        aria-expanded={statusMenu?.taskId === task._id}
                        title={task.status ?? "בחר סטטוס"}
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </aside>

      {/* תפריט סטטוס */}
      {statusMenu && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="סגור תפריט סטטוס"
            onClick={() => setStatusMenu(null)}
          />
          <div
            className="fixed z-50 min-w-[12rem] max-w-[16rem] max-h-[min(20rem,calc(100vh-1rem))] overflow-y-auto rounded-2xl border-2 border-black bg-white shadow-lg py-1"
            style={{
              top: statusMenu.top,
              bottom: statusMenu.bottom,
              left: Math.max(8, statusMenu.left - 40),
            }}
            role="listbox"
            aria-label="בחירת סטטוס משימה"
            dir="rtl"
          >
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                role="option"
                aria-selected={tasks?.find((t) => t._id === statusMenu.taskId)?.status === opt}
                onClick={() => handleSelectStatus(statusMenu.taskId, opt)}
                className="w-full flex flex-row items-center gap-2 text-right px-4 py-2 text-sm text-black hover:bg-black/5"
                dir="rtl"
              >
                <span
                  className="block w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: getStatusColor(opt) ?? "transparent" }}
                  aria-hidden="true"
                />
                <span>{opt}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* סקירת סטטוסים – משימות לפי סוג פעולה */}
      {statusesOverviewOpen && statusesSpotlight && (
        <button
          type="button"
          tabIndex={-1}
          className="fixed inset-0 z-[60] cursor-default bg-black/70"
          aria-label="סגור סטטוסים"
          onClick={() => setStatusesOverviewOpen(false)}
        />
      )}
      {statusesOverviewOpen && (
        <div
          className={`${statusesSpotlight ? "z-[70] shadow-2xl ring-4 ring-white/70" : "z-30 shadow-lg"} fixed flex flex-col gap-3 overflow-hidden rounded-2xl border-2 border-black bg-white/95 p-4 max-md:inset-x-3 max-md:top-14 max-md:bottom-3 max-md:w-auto max-md:min-w-0 max-md:max-w-none md:top-[10.5rem] md:bottom-4 md:right-[calc(min(30vw,380px)+2rem)] md:w-[28vw] md:min-w-[240px] md:max-w-[380px] md:p-5`}
          style={{ backgroundColor: cream }}
          aria-label="משימות לפי סטטוס"
          role="dialog"
        >
          <div className="relative flex flex-row items-center justify-center gap-2 shrink-0">
            <h3 className="text-xl font-semibold text-black text-center">סטטוסים</h3>
            <button
              type="button"
              onClick={() => setStatusesOverviewOpen(false)}
              className="absolute left-0 text-black/70 hover:text-black text-sm shrink-0"
              aria-label="סגור סטטוסים"
            >
              ✕
            </button>
          </div>

          <div
            className="flex flex-row gap-1.5 shrink-0"
            role="tablist"
            aria-label="סינון תצוגת סטטוסים"
            dir="rtl"
          >
            {(
              [
                { id: "all" as const, label: "הכל" },
                { id: "tasks" as const, label: "משימות" },
                { id: "siteOrg" as const, label: "ארגון אתר" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusesTab === tab.id}
                onClick={() => setStatusesTab(tab.id)}
                className={`flex-1 rounded-2xl border-2 border-black text-xs font-medium px-2 py-1.5 transition-colors ${
                  statusesTab === tab.id
                    ? "bg-black text-white"
                    : "bg-transparent text-black hover:bg-black/5"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0 overflow-auto flex flex-col gap-4" dir="rtl">
            {statusesTab === "all" &&
              (tasksByStatus.length === 0 && tasksWithoutStatus.length === 0 ? (
                <p className="text-black/60 text-sm text-center py-2">אין עדיין משימות עם סטטוס</p>
              ) : (
                <>
                  {tasksByStatus.map((group) => (
                    <section key={group.status} className="flex flex-col gap-2">
                      <div className="flex flex-row items-center gap-2">
                        <span
                          className="inline-block w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: group.color ?? "transparent" }}
                          aria-hidden="true"
                        />
                        <h4 className="text-sm font-semibold text-black">
                          {group.status}
                          <span className="text-black/50 font-normal"> ({group.tasks.length})</span>
                        </h4>
                      </div>
                      <ul className="flex flex-col gap-1.5 pr-1">
                        {group.tasks.map((task) => (
                          <li key={task._id}>
                            <button
                              type="button"
                              onClick={() => handleSelectTask(task, { fromStatuses: true })}
                              className="w-full text-right rounded-xl border border-black/20 bg-white/70 px-3 py-2 text-sm font-medium text-black hover:bg-white transition-colors"
                            >
                              *{task.name}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}

                  {tasksWithoutStatus.length > 0 && (
                    <section className="flex flex-col gap-2">
                      <div className="flex flex-row items-center gap-2">
                        <span
                          className="inline-block w-3.5 h-3.5 rounded-full border border-black/20 shrink-0 bg-transparent"
                          aria-hidden="true"
                        />
                        <h4 className="text-sm font-semibold text-black">
                          ללא סטטוס
                          <span className="text-black/50 font-normal">
                            {" "}
                            ({tasksWithoutStatus.length})
                          </span>
                        </h4>
                      </div>
                      <ul className="flex flex-col gap-1.5 pr-1">
                        {tasksWithoutStatus.map((task) => (
                          <li key={task._id}>
                            <button
                              type="button"
                              onClick={() => handleSelectTask(task, { fromStatuses: true })}
                              className="w-full text-right rounded-xl border border-black/20 bg-white/70 px-3 py-2 text-sm font-medium text-black hover:bg-white transition-colors"
                            >
                              *{task.name}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </>
              ))}

            {statusesTab === "tasks" &&
              (projectsWithOpenTasks === undefined ? (
                <p className="text-black/60 text-sm text-center py-2">טוען...</p>
              ) : projectsWithOpenTasks.length === 0 ? (
                <p className="text-black/60 text-sm text-center py-2">
                  אין פרויקטים עם משימות פתוחות
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {projectsWithOpenTasks.map((project) => {
                    const task = (tasks ?? []).find((t) => t._id === project.taskId);
                    return (
                      <li
                        key={project.taskId}
                        className="rounded-xl border border-black/20 bg-white/70 px-3 py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (task) handleSelectTask(task, { fromStatuses: true });
                          }}
                          className="w-full text-right font-bold text-sm text-black hover:underline mb-1.5"
                        >
                          *{project.projectName}
                        </button>
                        <ul className="flex flex-col gap-1 pr-1">
                          {project.tasks.map((openTask) => (
                            <li
                              key={`${openTask.entryId}:${openTask.subtaskIndex ?? "all"}`}
                              className="text-sm text-black/80"
                            >
                              • {openTask.text}
                            </li>
                          ))}
                        </ul>
                      </li>
                    );
                  })}
                </ul>
              ))}

            {statusesTab === "siteOrg" &&
              (siteOrgRequiredTasks.length === 0 && siteOrgInDrawingTasks.length === 0 ? (
                <p className="text-black/60 text-sm text-center py-2">
                  אין פרויקטים בארגון אתר כרגע
                </p>
              ) : (
                <>
                  {siteOrgRequiredTasks.length > 0 && (
                    <section className="flex flex-col gap-2">
                      <h4 className="text-sm font-semibold text-black">
                        א״א נדרש
                        <span className="text-black/50 font-normal">
                          {" "}
                          ({siteOrgRequiredTasks.length})
                        </span>
                      </h4>
                      <ul className="flex flex-col gap-1.5 pr-1">
                        {siteOrgRequiredTasks.map((task) => {
                          const pendingBlink = siteOrgPendingClass(task);
                          return (
                            <li key={task._id}>
                              <button
                                type="button"
                                onClick={() => handleSelectTask(task, { fromStatuses: true })}
                                className={`w-full text-right rounded-xl border border-black/20 px-3 py-2 text-sm font-medium text-black hover:opacity-90 transition-opacity ${pendingBlink}`}
                                style={
                                  pendingBlink
                                    ? undefined
                                    : { backgroundColor: SITE_ORG_REQUIRED_BG }
                                }
                              >
                                *{task.name}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}

                  {siteOrgInDrawingTasks.length > 0 && (
                    <section className="flex flex-col gap-2">
                      <h4 className="text-sm font-semibold text-black">
                        א״א בשרטוט
                        <span className="text-black/50 font-normal">
                          {" "}
                          ({siteOrgInDrawingTasks.length})
                        </span>
                      </h4>
                      <ul className="flex flex-col gap-1.5 pr-1">
                        {siteOrgInDrawingTasks.map((task) => (
                          <li key={task._id}>
                            <button
                              type="button"
                              onClick={() => handleSelectTask(task, { fromStatuses: true })}
                              className="w-full text-right rounded-xl border border-black/20 px-3 py-2 text-sm font-medium text-black hover:opacity-90 transition-opacity"
                              style={{ backgroundColor: SITE_ORG_IN_DRAWING_BG }}
                            >
                              *{task.name}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </>
              ))}
          </div>
        </div>
      )}

      {/* תצוגה מהירה בריחוף – למחשב בלבד */}
      {hoveredTask && !selectedTask && !popupOpen && !statusMenu && !statusesOverviewOpen && (
        <div
          className="pointer-events-none fixed z-30 hidden max-w-[280px] rounded-xl border-2 border-black bg-white px-3 py-2 shadow-lg md:block"
          style={{
            right: "calc(min(30vw, 380px) + 2.25rem)",
            top: hoveredTask.top,
          }}
          role="tooltip"
          dir="rtl"
        >
          <p className="text-black text-sm leading-relaxed whitespace-pre-wrap">
            {hoveredTask.task.description}
          </p>
          {hoveredTask.task.status && (
            <p className="mt-2 text-sm font-medium text-black/70 flex flex-row items-center gap-2">
              <span
                className="inline-block w-3 h-3 rounded-full border border-black/20 shrink-0"
                style={{
                  backgroundColor: getStatusColor(hoveredTask.task.status) ?? "transparent",
                }}
                aria-hidden="true"
              />
              {hoveredTask.task.status}
            </p>
          )}
        </div>
      )}

      {/* תצוגת תיאור בלחיצה + עריכה + משימות נוספות (מתחת לחלונית כל המשימות כשהיא פתוחה) */}
      {selectedTask && (
        <div
          className="fixed z-40 flex flex-col gap-3 overflow-hidden rounded-2xl border-2 border-black bg-white/95 p-4 shadow-lg max-md:inset-x-3 max-md:top-14 max-md:bottom-3 max-md:w-auto max-md:min-w-0 max-md:max-w-none md:top-[10.5rem] md:bottom-4 md:right-[calc(min(30vw,380px)+2rem)] md:w-[28vw] md:min-w-[240px] md:max-w-[380px] md:p-5"
          style={{ backgroundColor: cream }}
          aria-label={`תיאור המשימה ${selectedTask.name}`}
          role="dialog"
        >
          <div className="flex flex-row items-center justify-between gap-2 shrink-0">
            <div className="flex flex-row items-center gap-2 min-w-0" dir="rtl">
              <h3 className="text-xl font-semibold text-black truncate">*{selectedTask.name}</h3>
              {selectedTask.status && (
                <span
                  className="inline-flex flex-col items-center gap-0.5 shrink-0"
                  title={selectedTask.status}
                >
                  <span
                    className="inline-block w-3.5 h-3.5 rounded-full border border-black/20"
                    style={{
                      backgroundColor: getStatusColor(selectedTask.status) ?? "transparent",
                    }}
                    aria-hidden="true"
                  />
                  <span className="text-[10px] leading-tight text-black/70 max-w-[4.5rem] text-center truncate">
                    {selectedTask.status}
                  </span>
                </span>
              )}
            </div>
            <div className="flex flex-row items-center gap-2 shrink-0">
              {openedFromStatuses && (
                <button
                  type="button"
                  onClick={handleBackToStatuses}
                  className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
                  aria-label="חזור לרשימת סטטוסים"
                >
                  חזור
                </button>
              )}
              {!isEditingDescription && (
                <button
                  type="button"
                  onClick={handleStartEdit}
                  className="w-9 h-9 rounded-full border-2 border-black bg-transparent text-black flex items-center justify-center hover:bg-black/5 transition-colors"
                  aria-label="עריכת תיאור"
                  title="עריכת תיאור"
                >
                  <Pencil className="size-4" aria-hidden={true} />
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseSelected}
                className="text-black/70 hover:text-black text-sm"
                aria-label="סגור תיאור משימה"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2 shrink-0" dir="rtl">
            <div className="flex flex-row flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStartAddLink}
                className="rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-3 py-1.5 hover:bg-black/5 transition-colors"
              >
                הוסף קישור
              </button>
              {taskLinks?.map((link) => {
                const Icon =
                  link.category === "GIS"
                    ? Globe
                    : link.category === "גוגל מפות"
                      ? MapPinned
                      : Building2;
                if (isEditingDescription) {
                  return (
                    <button
                      key={link._id}
                      type="button"
                      onClick={() =>
                        handleStartEditLink({
                          _id: link._id,
                          url: link.url,
                          category: link.category as LinkCategory,
                        })
                      }
                      className={`w-9 h-9 rounded-lg border-2 border-black flex items-center justify-center transition-colors ${
                        editingLinkId === link._id
                          ? "bg-black text-white"
                          : "bg-transparent text-black hover:bg-black/5"
                      }`}
                      aria-label={`ערוך קישור ${link.category}`}
                      title={`ערוך ${link.category}`}
                    >
                      <Icon className="size-4" aria-hidden={true} />
                    </button>
                  );
                }
                return (
                  <a
                    key={link._id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-lg border-2 border-black bg-transparent text-black flex items-center justify-center hover:bg-black/5 transition-colors"
                    aria-label={`${link.category}: ${link.url}`}
                    title={link.category}
                  >
                    <Icon className="size-4" aria-hidden={true} />
                  </a>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setIsAddingLink(false);
                setContactsOpen((prev) => {
                  if (prev) {
                    setIsContactEditMode(false);
                    setSelectedContactIds([]);
                    resetContactForm();
                  }
                  return !prev;
                });
              }}
              className={`self-start rounded-2xl border-2 border-black text-sm font-medium px-3 py-1.5 transition-colors ${
                contactsOpen ? "bg-black text-white" : "bg-transparent text-black hover:bg-black/5"
              }`}
              aria-expanded={contactsOpen}
            >
              אנשי קשר
            </button>
          </div>

          {contactsOpen && (
            <section
              className="shrink-0 flex flex-col gap-2 rounded-xl border-2 border-black bg-white p-3 max-h-[45%] overflow-auto"
              dir="rtl"
              aria-label="אנשי קשר של הפרויקט"
            >
              <div className="flex flex-row items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-black">אנשי קשר</h4>
                <div className="flex flex-row items-center gap-2">
                  <button
                    type="button"
                    onClick={handleStartAddContact}
                    className="w-8 h-8 rounded-full border-2 border-black bg-transparent text-black text-lg font-semibold leading-none flex items-center justify-center hover:bg-black/5 transition-colors"
                    aria-label="הוסף איש קשר"
                    title="הוסף איש קשר"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleContactEditMode}
                    className={`w-8 h-8 rounded-full border-2 border-black flex items-center justify-center transition-colors ${
                      isContactEditMode
                        ? "bg-black text-white"
                        : "bg-transparent text-black hover:bg-black/5"
                    }`}
                    aria-label="עריכת אנשי קשר"
                    aria-pressed={isContactEditMode}
                    title="עריכה"
                  >
                    <Pencil className="size-3.5" aria-hidden={true} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setContactsOpen(false);
                      setIsContactEditMode(false);
                      setSelectedContactIds([]);
                      resetContactForm();
                    }}
                    className="text-black/70 hover:text-black text-sm"
                    aria-label="סגור אנשי קשר"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {isContactEditMode && selectedContactIds.length > 0 && !editingContactId && (
                <div className="flex flex-row items-center justify-between gap-2 rounded-xl border border-black/20 bg-white/70 px-3 py-2">
                  <span className="text-sm text-black/70">נבחרו {selectedContactIds.length}</span>
                  <div className="flex flex-row items-center gap-2">
                    {selectedContactIds.length === 1 && (
                      <button
                        type="button"
                        onClick={handleStartSelectedContactEdit}
                        className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
                      >
                        ערוך
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteSelectedContacts()}
                      className="rounded-2xl border-2 border-red-600 bg-transparent text-red-700 text-xs font-medium px-3 py-1 hover:bg-red-50"
                    >
                      מחק
                    </button>
                  </div>
                </div>
              )}

              {(isAddingContact || editingContactId) && (
                <div className="flex flex-col gap-2 rounded-xl border border-black/20 bg-white/80 px-3 py-2">
                  <div className="flex flex-row items-center gap-1.5">
                    <User className={filledIconClass} fill="currentColor" aria-hidden={true} />
                    <label className="sr-only" htmlFor="notebook-contact-name">
                      שם
                    </label>
                    <input
                      id="notebook-contact-name"
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="שם"
                      className="w-full min-w-0 rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm font-semibold text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
                    />
                  </div>
                  <div
                    className="flex flex-row items-center justify-between gap-3 w-full"
                    dir="rtl"
                  >
                    <div className="flex flex-row items-center gap-1.5 min-w-[7rem] flex-1">
                      <Phone className={phoneIconClass} fill="currentColor" aria-hidden={true} />
                      <label className="sr-only" htmlFor="notebook-contact-phone">
                        טלפון
                      </label>
                      <input
                        id="notebook-contact-phone"
                        type="tel"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        className="w-full min-w-0 rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black/20"
                        aria-label="טלפון"
                        dir="ltr"
                      />
                    </div>
                    <div
                      className="flex flex-row items-center gap-1.5 min-w-[7rem] flex-1 justify-end"
                      dir="ltr"
                    >
                      <Mail className={mailIconClass} aria-hidden={true} />
                      <label className="sr-only" htmlFor="notebook-contact-email">
                        מייל
                      </label>
                      <input
                        id="notebook-contact-email"
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        className="w-full min-w-0 rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black/20"
                        aria-label="מייל"
                        dir="ltr"
                      />
                    </div>
                  </div>
                  <div className="flex flex-row justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleCancelAddContact}
                      className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
                    >
                      ביטול
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveContact}
                      disabled={savingContact || !contactName.trim()}
                      className="rounded-2xl border-2 border-black bg-black text-white text-xs font-medium px-3 py-1 hover:bg-black/90 disabled:opacity-60"
                    >
                      {savingContact ? "שומר..." : "שמור"}
                    </button>
                  </div>
                </div>
              )}

              {taskContacts === undefined ? (
                <p className="text-sm text-black/60">טוען...</p>
              ) : taskContacts.length === 0 && !isAddingContact && !editingContactId ? (
                <p className="text-sm text-black/60">אין אנשי קשר עדיין</p>
              ) : taskContacts.length > 0 ? (
                <ul className="flex flex-col gap-3">
                  {taskContacts.map((contact) => {
                    if (editingContactId === contact._id) return null;
                    const isChecked = selectedContactIds.includes(contact._id);

                    return (
                      <li
                        key={contact._id}
                        className={`flex flex-row items-start gap-2 text-sm text-black ${
                          isContactEditMode && isChecked
                            ? "rounded-xl border border-black bg-white px-3 py-2"
                            : "border border-black/15 rounded-xl px-3 py-2"
                        }`}
                      >
                        {isContactEditMode && (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleContactSelection(contact._id)}
                            className="size-4 shrink-0 mt-1 accent-black"
                            aria-label={`בחר ${contact.name}`}
                          />
                        )}
                        <div className="flex-1 min-w-0 flex flex-col gap-2 text-right">
                          <div className="flex flex-row items-center gap-1.5 font-semibold text-base min-w-0">
                            <User
                              className={filledIconClass}
                              fill="currentColor"
                              aria-hidden={true}
                            />
                            <span className="truncate">{contact.name}</span>
                          </div>
                          <div
                            className="flex flex-row items-center justify-between gap-3 w-full"
                            dir="rtl"
                          >
                            {contact.phone ? (
                              isContactEditMode ? (
                                <span className="flex flex-row items-center gap-1.5">
                                  <Phone
                                    className={phoneIconClass}
                                    fill="currentColor"
                                    aria-hidden={true}
                                  />
                                  {contact.phone}
                                </span>
                              ) : (
                                <a
                                  href={`tel:${contact.phone}`}
                                  className="flex flex-row items-center gap-1.5 hover:underline"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Phone
                                    className={phoneIconClass}
                                    fill="currentColor"
                                    aria-hidden={true}
                                  />
                                  {contact.phone}
                                </a>
                              )
                            ) : (
                              <span />
                            )}
                            {contact.email ? (
                              <span
                                className="flex flex-row items-center gap-1.5 min-w-0 break-all"
                                dir="ltr"
                              >
                                {isContactEditMode ? (
                                  <>
                                    <Mail className={mailIconClass} aria-hidden={true} />
                                    {contact.email}
                                  </>
                                ) : (
                                  <a
                                    href={`mailto:${contact.email}`}
                                    className="flex flex-row items-center gap-1.5 hover:underline min-w-0"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <Mail className={mailIconClass} aria-hidden={true} />
                                    {contact.email}
                                  </a>
                                )}
                                <CopyEmailButton email={contact.email} />
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </section>
          )}

          {isAddingLink && (
            <div
              className="shrink-0 flex flex-col gap-3 rounded-xl border-2 border-black bg-white p-3"
              dir="rtl"
              role="dialog"
              aria-label={editingLinkId ? "עריכת קישור" : "הוספת קישור"}
            >
              <div className="flex flex-row items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-black">
                  {editingLinkId ? "עריכת קובץ מצורף" : "קישור חדש"}
                </h4>
                <button
                  type="button"
                  onClick={handleCancelAddLink}
                  className="text-black/70 hover:text-black text-sm"
                  aria-label="סגור עריכת קישור"
                >
                  ✕
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="notebook-link-url" className="text-sm font-medium text-black">
                  קישור
                </label>
                <input
                  id="notebook-link-url"
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  className="w-full rounded-xl border border-black/20 bg-white px-3 py-2 text-black text-sm placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
                  placeholder="https://..."
                  dir="ltr"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-black">סיווג</span>
                <div className="flex flex-row flex-wrap gap-2">
                  {LINK_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setLinkCategory(cat)}
                      className={`rounded-2xl border-2 border-black text-sm font-medium px-3 py-1.5 transition-colors ${
                        linkCategory === cat
                          ? "bg-black text-white"
                          : "bg-transparent text-black hover:bg-black/5"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-row justify-end gap-2">
                {editingLinkId && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteLink(editingLinkId)}
                    className="rounded-2xl border-2 border-red-600 bg-transparent text-red-700 text-sm font-medium px-4 py-1.5 hover:bg-red-50"
                  >
                    מחק
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleSaveLink()}
                  disabled={savingLink || !linkUrl.trim() || !linkCategory}
                  className="rounded-2xl border-2 border-black bg-black text-white text-sm font-medium px-4 py-1.5 hover:bg-black/90 disabled:opacity-60"
                >
                  {savingLink ? "שומר..." : "שמור"}
                </button>
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-auto flex flex-col gap-3" dir="rtl">
            {isEditingDescription ? (
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="notebook-edit-description"
                  className="text-sm font-medium text-black"
                >
                  תיאור
                </label>
                <textarea
                  id="notebook-edit-description"
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  rows={4}
                  className="w-full resize-y min-h-[4rem] rounded-xl border border-black/20 bg-white px-3 py-2 text-black text-sm placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
                />
                <label className="inline-flex items-center gap-2 text-sm text-black cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={editNeedsSiteOrg}
                    onChange={(e) => setEditNeedsSiteOrg(e.target.checked)}
                    className="size-4 accent-black"
                  />
                  יש צורך בארגון אתר
                </label>

                <div className="flex flex-col gap-2 rounded-xl border border-black/20 bg-white/70 px-3 py-2">
                  <div className="flex flex-row items-center justify-between gap-2">
                    <p className="text-sm font-medium text-black">קבצים מצורפים</p>
                    <button
                      type="button"
                      onClick={handleStartAddLink}
                      className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
                    >
                      הוסף
                    </button>
                  </div>
                  {taskLinks && taskLinks.length > 0 ? (
                    <ul className="flex flex-col gap-1.5">
                      {taskLinks.map((link) => (
                        <li
                          key={link._id}
                          className="flex flex-row items-center justify-between gap-2 text-sm"
                        >
                          <span className="min-w-0 truncate font-semibold text-black">
                            {link.category}
                          </span>
                          <div className="flex flex-row items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                handleStartEditLink({
                                  _id: link._id,
                                  url: link.url,
                                  category: link.category as LinkCategory,
                                })
                              }
                              className="text-black/70 hover:text-black text-xs font-medium px-2 py-1 rounded-md border border-black/20 hover:bg-black/5"
                            >
                              ערוך
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteLink(link._id)}
                              className="text-red-700 hover:text-red-900 text-xs font-medium px-2 py-1 rounded-md border border-red-200 hover:bg-red-50"
                            >
                              מחק
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-black/50">אין קבצים מצורפים</p>
                  )}
                </div>

                <div className="flex flex-row justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-3 py-1.5 hover:bg-black/5"
                  >
                    ביטול
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveEdit()}
                    disabled={savingEdit || !editDraft.trim()}
                    className="rounded-2xl border-2 border-black bg-black text-white text-sm font-medium px-4 py-1.5 hover:bg-black/90 disabled:opacity-60"
                  >
                    {savingEdit ? "שומר..." : "שמור"}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-black text-sm leading-relaxed whitespace-pre-wrap">
                {selectedTask.description}
              </p>
            )}

            {isAddingEntry && (
              <div className="flex flex-col gap-2 rounded-xl border border-black/20 bg-white p-3">
                <label htmlFor="notebook-new-entry" className="text-sm font-medium text-black">
                  משימה חדשה
                </label>
                <textarea
                  id="notebook-new-entry"
                  value={entryDraft}
                  onChange={(e) => setEntryDraft(e.target.value)}
                  rows={3}
                  className="w-full resize-y min-h-[4rem] rounded-xl border border-black/20 bg-white px-3 py-3 md:py-2 text-base md:text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
                  placeholder={"לדוגמה: לשים גדר כפולה..להציג תמרון לבאגר..להציב אדום לבן"}
                  // biome-ignore lint/a11y/noAutofocus: mobile meeting flow – jump straight to typing
                  autoFocus
                />
                <p className="text-xs text-black/50">
                  להפרדת תתי־משימות השתמש ב־.. בין כל תת־משימה
                </p>
                <div className="flex flex-row justify-stretch md:justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleCancelAddEntry}
                    className="flex-1 md:flex-none rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-3 py-3 md:py-1.5 hover:bg-black/5"
                  >
                    ביטול
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEntry}
                    disabled={savingEntry || !entryDraft.trim()}
                    className="flex-1 md:flex-none rounded-2xl border-2 border-black bg-black text-white text-sm font-medium px-4 py-3 md:py-1.5 hover:bg-black/90 disabled:opacity-60"
                  >
                    {savingEntry ? "שומר..." : "שמור"}
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1 pb-16 md:pb-0">
              <div className="flex flex-row items-center gap-2" dir="rtl">
                <h4 className="text-sm font-semibold text-black/70">משימות</h4>
                <button
                  type="button"
                  onClick={handleStartAddEntry}
                  className="hidden md:flex w-9 h-9 rounded-full border-2 border-black bg-transparent text-black text-xl font-semibold leading-none items-center justify-center hover:bg-black/5 transition-colors"
                  aria-label="הוסף משימה לתיאור"
                  title="הוסף משימה"
                >
                  +
                </button>
              </div>
              {/* כפתור בולט במובייל להוספת משימה בפגישות */}
              {!isAddingEntry && (
                <button
                  type="button"
                  onClick={handleStartAddEntry}
                  className="md:hidden w-full rounded-2xl border-2 border-black bg-black text-white text-base font-semibold py-3 hover:bg-black/90 transition-colors"
                  aria-label="הוסף משימה לפרויקט"
                >
                  + הוסף משימה
                </button>
              )}
              {taskEntries && taskEntries.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {taskEntries.map((entry) => {
                    const subtasks = splitSubtasks(entry.text);
                    const completedSet = new Set(entry.completedSubtasks ?? []);
                    const hasSubtasks = subtasks.length > 1;

                    return (
                      <li
                        key={entry._id}
                        className="rounded-xl border border-black/20 bg-white px-3 py-2 text-sm text-black"
                      >
                        {editingEntryId === entry._id ? (
                          <div className="flex flex-col gap-2">
                            <textarea
                              value={editingEntryDraft}
                              onChange={(e) => setEditingEntryDraft(e.target.value)}
                              rows={4}
                              className="w-full resize-y min-h-[3rem] rounded-xl border border-black/20 bg-white px-3 py-2 text-black text-sm focus:outline-none focus:ring-2 focus:ring-black/20"
                            />
                            <p className="text-xs text-black/50">הפרד תתי־משימות עם ..</p>
                            <div className="flex flex-row justify-end gap-2">
                              <button
                                type="button"
                                onClick={handleCancelEditEntry}
                                className="rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-3 py-1.5 hover:bg-black/5"
                              >
                                ביטול
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveEditEntry}
                                disabled={savingEntryEdit || !editingEntryDraft.trim()}
                                className="rounded-2xl border-2 border-black bg-black text-white text-sm font-medium px-4 py-1.5 hover:bg-black/90 disabled:opacity-60"
                              >
                                {savingEntryEdit ? "שומר..." : "שמור"}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-2">
                            <div className="flex flex-row items-start justify-between gap-2">
                              <div className="flex-1 min-w-0 flex flex-col gap-1" dir="rtl">
                                {subtasks.map((part, index) => {
                                  const isDone = completedSet.has(index);
                                  const isLast = index === subtasks.length - 1;
                                  return (
                                    <button
                                      key={`${entry._id}-${index}`}
                                      type="button"
                                      onClick={() =>
                                        void handleToggleSubtask(entry._id, index, isDone)
                                      }
                                      className={`text-right leading-relaxed transition-colors rounded-md px-1 -mx-1 hover:bg-black/5 ${
                                        isDone ? "text-black/40 line-through" : "text-black"
                                      }`}
                                      aria-pressed={isDone}
                                      aria-label={
                                        isDone
                                          ? `בטל מחיקת תת־משימה: ${part}`
                                          : `סמן תת־משימה כמחוקה: ${part}`
                                      }
                                      title={isDone ? "לחיצה לביטול הסימון" : "לחיצה לסימון כבוצע"}
                                    >
                                      {part}
                                      {hasSubtasks && !isLast ? ".." : ""}
                                    </button>
                                  );
                                })}
                              </div>
                              <label className="shrink-0 inline-flex items-center gap-1.5 text-xs font-medium text-black cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={entry.completed === true}
                                  onChange={(e) =>
                                    void handleToggleEntryCompleted(entry._id, e.target.checked)
                                  }
                                  className="size-4 accent-black"
                                  aria-label={
                                    entry.completed ? "בטל סימון בוצע" : "סמן משימה כבוצעה"
                                  }
                                />
                                בוצע
                              </label>
                            </div>
                            <div className="flex flex-row justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleStartEditEntry(entry._id, entry.text)}
                                className="text-black/70 hover:text-black text-xs font-medium px-2 py-1 rounded-md border border-black/20 hover:bg-black/5"
                              >
                                ערוך
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteEntry(entry._id)}
                                className="text-red-700 hover:text-red-900 text-xs font-medium px-2 py-1 rounded-md border border-red-200 hover:bg-red-50"
                              >
                                מחק
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      <OpenTasksReminder
        ready={isAuthenticated && tasks !== undefined && projectsWithOpenTasks !== undefined}
        suspended={isReminderSuspended}
        projectsWithTasks={projectsWithOpenTasks?.length ?? 0}
        siteOrgRequired={(tasks ?? []).filter((t) => t.needsSiteOrganization === true).length}
        siteOrgInDrawing={
          (tasks ?? []).filter(
            (t) => t.siteOrganizationInDrawing === true && t.needsSiteOrganization !== true
          ).length
        }
        onCheck={handleCheckFromReminder}
      />

      {siteOrgPromptTaskId && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
          role="presentation"
        >
          <div
            className="w-full max-w-sm rounded-2xl border-2 border-black bg-white p-5 flex flex-col gap-5 shadow-lg"
            style={{ backgroundColor: cream }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="site-org-prompt-title"
            dir="rtl"
          >
            <h3 id="site-org-prompt-title" className="text-xl font-semibold text-black text-center">
              האם נדרש ארגון אתר
            </h3>
            <div className="flex flex-row justify-center gap-3">
              <button
                type="button"
                onClick={() => void handleSiteOrgAnswer(true)}
                disabled={savingSiteOrg}
                className="rounded-2xl border-2 border-black bg-black text-white text-sm font-medium px-6 py-2 hover:bg-black/90 disabled:opacity-60"
              >
                כן
              </button>
              <button
                type="button"
                onClick={() => void handleSiteOrgAnswer(false)}
                disabled={savingSiteOrg}
                className="rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-6 py-2 hover:bg-black/5 disabled:opacity-60"
              >
                לא
              </button>
            </div>
          </div>
        </div>
      )}

      {siteOrgUpdatePromptTaskId && (
        <SiteOrgUpdatePrompt
          taskId={siteOrgUpdatePromptTaskId}
          onClose={closeSiteOrgUpdatePrompt}
          onAnswered={(answer) => {
            if (selectedTask?._id !== siteOrgUpdatePromptTaskId) return;
            setSelectedTask({
              ...selectedTask,
              needsSiteOrganization: answer === "notSent",
              siteOrganizationInDrawing: answer === "sent",
              siteOrganizationUpdatePending: answer === "notSent",
            });
          }}
        />
      )}

      {signedPlansPromptTaskId && (
        <SignedPlansDownloadPrompt
          taskId={signedPlansPromptTaskId}
          onClose={() => setSignedPlansPromptTaskId(null)}
          onAnswered={(answer) => {
            if (selectedTask?._id !== signedPlansPromptTaskId) return;
            setSelectedTask({
              ...selectedTask,
              signedPlansDownloadReminder: answer === "remind",
            });
          }}
        />
      )}

      {popupOpen && (
        <div
          className="fixed z-50 flex flex-col gap-4 overflow-y-auto rounded-2xl border-2 border-black bg-white/95 p-4 shadow-lg max-md:inset-x-3 max-md:top-14 max-md:bottom-3 max-md:w-auto max-md:min-w-0 max-md:max-w-none md:top-[10.5rem] md:bottom-auto md:right-[calc(min(30vw,380px)+2rem)] md:w-[28vw] md:min-w-[240px] md:max-w-[380px] md:p-5"
          style={{ backgroundColor: cream }}
          aria-label="הוספת משימה חדשה"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex flex-row items-center justify-between gap-2">
            <h3 className="text-xl font-semibold text-black">משימה חדשה</h3>
            <button
              type="button"
              onClick={handleClosePopup}
              className="text-black/70 hover:text-black text-sm shrink-0"
              aria-label="סגור"
            >
              ✕
            </button>
          </div>

          <div className="flex flex-col gap-1.5" dir="rtl">
            <label htmlFor="notebook-task-name" className="text-sm font-medium text-black">
              שם המשימה
            </label>
            <input
              id="notebook-task-name"
              type="text"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              className="w-full rounded-xl border border-black/20 bg-white px-3 py-3 md:py-2 text-base md:text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
              placeholder="לדוגמה: יהודה הלוי 74"
            />
          </div>

          <div className="flex flex-col gap-1.5" dir="rtl">
            <label htmlFor="notebook-task-description" className="text-sm font-medium text-black">
              תיאור
            </label>
            <textarea
              id="notebook-task-description"
              value={taskDescription}
              onChange={(e) => setTaskDescription(e.target.value)}
              rows={4}
              className="w-full resize-y min-h-[5rem] rounded-xl border border-black/20 bg-white px-3 py-3 md:py-2 text-base md:text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
              placeholder="לדוגמה: להוסיף הסדר חסימה ולשלוח ללקוח"
            />
          </div>

          <div className="flex flex-row justify-stretch md:justify-end">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !taskName.trim() || !taskDescription.trim()}
              className="w-full md:w-auto rounded-2xl border-2 border-black bg-black text-white font-medium px-4 py-3 md:py-2 text-base md:text-sm hover:bg-black/90 disabled:opacity-60"
            >
              {saving ? "שומר..." : "שמור"}
            </button>
          </div>
        </div>
      )}

      {qrOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="סגור ברקוד"
            onClick={() => setQrOpen(false)}
          />
          <div
            className="relative w-full max-w-sm rounded-2xl border-2 border-black bg-white p-5 flex flex-col gap-4 shadow-lg"
            style={{ backgroundColor: cream }}
            role="dialog"
            aria-modal="true"
            aria-label="ברקוד למחברת בטלפון"
            dir="rtl"
            onKeyDown={(e) => {
              if (e.key === "Escape") setQrOpen(false);
            }}
          >
            <div className="flex flex-row items-center justify-between gap-2">
              <h3 className="text-xl font-semibold text-black">מחברת בטלפון</h3>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                className="text-black/70 hover:text-black text-sm shrink-0"
                aria-label="סגור"
              >
                ✕
              </button>
            </div>

            <p className="text-sm text-black/70">סרוק את הברקוד בטלפון כדי לפתוח את המחברת</p>

            {!notebookUrl ? (
              <p className="text-sm text-black/50 text-center py-8">טוען ברקוד...</p>
            ) : (
              <>
                <div className="mx-auto rounded-xl border border-black/15 bg-white p-3 relative">
                  <QRCodeSVG
                    value={notebookUrl}
                    size={220}
                    level="M"
                    marginSize={1}
                    aria-label="ברקוד לקישור המחברת"
                  />
                  {qrLoading && (
                    <p className="absolute inset-x-0 bottom-2 text-center text-[11px] text-black/50">
                      מעדכן קישור...
                    </p>
                  )}
                </div>

                <p className="text-xs text-black/50 break-all text-center" dir="ltr">
                  {notebookUrl}
                </p>

                {qrSource === "tunnel" && (
                  <p className="text-xs text-black/60 bg-white/80 border border-black/10 rounded-xl px-3 py-2">
                    הברקוד משתמש במנהרה מאובטחת לטלפון. ודא ש־
                    <span dir="ltr"> bun dev </span>
                    ו־
                    <span dir="ltr"> bun phone </span>
                    רצים במקביל.
                  </p>
                )}

                {qrSource === "lan" && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    כרגע אין מנהרה פעילה — הקישור הוא ברשת המקומית וייתכן שייתקע בטלפון. להפעלה
                    אמינה הרץ בטרמינל נפרד: <span dir="ltr">bun phone</span>, העתק את כתובת ה־
                    trycloudflare לקובץ <span dir="ltr">.tunnel-url</span>, ואז פתח שוב את הברקוד.
                  </p>
                )}

                {(notebookUrl.includes("localhost") || notebookUrl.includes("127.0.0.1")) && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    הקישור הוא localhost — מהטלפון זה לא יעבוד. הרץ <span dir="ltr">bun phone</span>{" "}
                    והגדר את כתובת המנהרה.
                  </p>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(notebookUrl);
                    } catch {
                      // ignore clipboard errors
                    }
                  }}
                  className="rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-4 py-2 hover:bg-black/5"
                >
                  העתק קישור
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
