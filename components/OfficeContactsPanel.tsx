"use client";

import { useAuth } from "@clerk/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import {
  BadgeCheck,
  ChevronDown,
  ChevronLeft,
  IdCard,
  Mail,
  Pencil,
  Phone,
  User,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { CopyEmailButton } from "@/components/CopyEmailButton";
import { MiscWorksPanel } from "@/components/MiscWorksPanel";
import { OutlookEventsPanel } from "@/components/OutlookEventsPanel";
import { ReviewPanel } from "@/components/ReviewPanel";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const SurveyMapModal = dynamic(
  () =>
    import("@/components/survey-map/SurveyMapModal").then((m) => m.SurveyMapModal),
  { ssr: false }
);

const ImageStitchingTool = dynamic(
  () =>
    import("@/features/image-stitching/components/ImageStitchingTool").then(
      (m) => m.ImageStitchingTool
    ),
  { ssr: false }
);

const cream = "#FFFDF7";
const filledIconClass = "size-4 shrink-0 text-black fill-black stroke-black";
const phoneIconClass = "size-4 shrink-0 text-green-600 fill-green-600 stroke-green-600";
const mailIconClass = "size-4 shrink-0 text-black stroke-black fill-none";
const squareSideButtonClass =
  "size-24 rounded-2xl border-2 border-black text-black font-bold text-sm leading-tight flex items-center justify-center text-center px-2 hover:bg-black/5 transition-colors";

function DepartmentContacts({
  departmentId,
  isEditMode,
  selectedIds,
  onToggleSelection,
  editingId,
  onResetEdit,
  searchQuery,
}: {
  departmentId: Id<"generalContactDepartments">;
  isEditMode: boolean;
  selectedIds: Id<"generalContacts">[];
  onToggleSelection: (id: Id<"generalContacts">) => void;
  editingId: Id<"generalContacts"> | null;
  onResetEdit: () => void;
  searchQuery: string;
}) {
  const contacts = useQuery(api.generalContacts.listByDepartment, { departmentId });
  const addContact = useMutation(api.generalContacts.add);
  const updateContact = useMutation(api.generalContacts.update);

  const [isAdding, setIsAdding] = useState(false);
  const [localEditingId, setLocalEditingId] = useState<Id<"generalContacts"> | null>(null);
  const [expandedContactId, setExpandedContactId] = useState<Id<"generalContacts"> | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const activeEditingId = localEditingId;

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visibleContacts = useMemo(() => {
    const list = contacts ?? [];
    if (!normalizedSearch) return list;
    return list.filter((c) => c.name.toLowerCase().includes(normalizedSearch));
  }, [contacts, normalizedSearch]);

  useEffect(() => {
    if (!editingId || !contacts) return;
    const contact = contacts.find((c) => c._id === editingId);
    if (!contact) return;
    setIsAdding(false);
    setLocalEditingId(contact._id);
    setName(contact.name);
    setPhone(contact.phone);
    setEmail(contact.email);
    setNotes(contact.notes ?? "");
  }, [editingId, contacts]);

  const resetForm = () => {
    setIsAdding(false);
    setLocalEditingId(null);
    setName("");
    setPhone("");
    setEmail("");
    setNotes("");
    onResetEdit();
  };

  const handleStartAdd = () => {
    setLocalEditingId(null);
    onResetEdit();
    setIsAdding(true);
    setName("");
    setPhone("");
    setEmail("");
    setNotes("");
  };

  const handleStartEditContact = (contact: {
    _id: Id<"generalContacts">;
    name: string;
    phone: string;
    email: string;
    notes?: string;
  }) => {
    setIsAdding(false);
    setExpandedContactId(null);
    setLocalEditingId(contact._id);
    setName(contact.name);
    setPhone(contact.phone);
    setEmail(contact.email);
    setNotes(contact.notes ?? "");
  };

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) return;

    setSaving(true);
    try {
      if (activeEditingId) {
        await updateContact({
          id: activeEditingId,
          name: trimmedName,
          phone: phone.trim(),
          email: email.trim(),
          notes: notes.trim() || undefined,
        });
      } else {
        await addContact({
          departmentId,
          name: trimmedName,
          phone: phone.trim(),
          email: email.trim(),
          notes: notes.trim() || undefined,
        });
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 pr-1">
      <div className="flex flex-row justify-start">
        <button
          type="button"
          onClick={handleStartAdd}
          className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
        >
          + איש קשר
        </button>
      </div>

      {(isAdding || localEditingId) && (
        <div className="flex flex-col gap-2 rounded-xl border border-black/20 bg-white px-3 py-2">
          <p className="text-xs font-medium text-black/70">
            {localEditingId ? "עריכת איש קשר" : "איש קשר חדש"}
          </p>
          <div className="flex flex-row items-center gap-1.5">
            <User className={filledIconClass} fill="currentColor" aria-hidden={true} />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="שם"
              className="w-full min-w-0 rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm font-semibold text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
              aria-label="שם איש קשר"
            />
          </div>
          <div className="flex flex-row items-center gap-1.5">
            <Phone className={phoneIconClass} fill="currentColor" aria-hidden={true} />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black/20"
              aria-label="טלפון"
              dir="ltr"
            />
          </div>
          <div className="flex flex-row items-center gap-1.5" dir="ltr">
            <Mail className={mailIconClass} aria-hidden={true} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black/20"
              aria-label="מייל"
              dir="ltr"
            />
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="הערות (אופציונלי)"
            className="w-full resize-y min-h-[2.5rem] rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
            aria-label="הערות"
          />
          <div className="flex flex-row justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
            >
              ביטול
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || !name.trim()}
              className="rounded-2xl border-2 border-black bg-black text-white text-xs font-medium px-3 py-1 hover:bg-black/90 disabled:opacity-60"
            >
              {saving ? "שומר..." : "שמור"}
            </button>
          </div>
        </div>
      )}

      {contacts === undefined ? (
        <p className="text-xs text-black/50">טוען...</p>
      ) : visibleContacts.length === 0 && !isAdding && !localEditingId ? (
        <p className="text-xs text-black/50">
          {normalizedSearch ? "לא נמצאו אנשי קשר לחיפוש" : "אין אנשי קשר במחלקה"}
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {visibleContacts
            .filter((c) => c._id !== localEditingId)
            .map((contact) => {
              const isChecked = selectedIds.includes(contact._id);
              const isExpanded = expandedContactId === contact._id;
              return (
                <li
                  key={contact._id}
                  className={`flex flex-col gap-2 text-sm text-black rounded-xl px-3 py-2 border ${
                    isEditMode && isChecked
                      ? "border-black bg-white"
                      : "border-black/15 bg-white/80"
                  }`}
                >
                  <div className="flex flex-row items-center gap-2">
                    {isEditMode && (
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleSelection(contact._id)}
                        className="size-4 shrink-0 accent-black"
                        aria-label={`בחר ${contact.name}`}
                      />
                    )}
                    <button
                      type="button"
                      className="flex-1 min-w-0 text-right font-semibold truncate hover:underline"
                      onClick={() => {
                        if (isEditMode) {
                          onToggleSelection(contact._id);
                          return;
                        }
                        setExpandedContactId((prev) => (prev === contact._id ? null : contact._id));
                      }}
                      aria-expanded={!isEditMode ? isExpanded : undefined}
                    >
                      {contact.name}
                    </button>
                  </div>

                  {!isEditMode && isExpanded && (
                    <div className="flex flex-col gap-2 border-t border-black/10 pt-2">
                      <div className="flex flex-row items-center justify-between gap-3 w-full">
                        {contact.phone ? (
                          <a
                            href={`tel:${contact.phone}`}
                            className="flex flex-row items-center gap-1.5 hover:underline"
                          >
                            <Phone
                              className={phoneIconClass}
                              fill="currentColor"
                              aria-hidden={true}
                            />
                            {contact.phone}
                          </a>
                        ) : (
                          <span className="text-xs text-black/40">אין טלפון</span>
                        )}
                        {contact.email ? (
                          <span className="flex flex-row items-center gap-1.5 min-w-0" dir="ltr">
                            <a
                              href={`mailto:${contact.email}`}
                              className="flex flex-row items-center gap-1.5 hover:underline break-all min-w-0"
                            >
                              <Mail className={mailIconClass} aria-hidden={true} />
                              {contact.email}
                            </a>
                            <CopyEmailButton email={contact.email} />
                          </span>
                        ) : (
                          <span className="text-xs text-black/40">אין מייל</span>
                        )}
                      </div>
                      {contact.notes ? (
                        <p className="text-xs text-black/55 whitespace-pre-wrap">{contact.notes}</p>
                      ) : null}
                      <div className="flex flex-row justify-end">
                        <button
                          type="button"
                          onClick={() => handleStartEditContact(contact)}
                          className="text-black/70 hover:text-black text-xs font-medium px-2 py-1 rounded-md border border-black/20 hover:bg-black/5"
                        >
                          ערוך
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
  );
}

export function OfficeContactsPanel() {
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { isAuthenticated } = useConvexAuth();
  const departments = useQuery(
    api.generalContactDepartments.listForUser,
    isAuthenticated ? {} : "skip"
  );
  const allContacts = useQuery(api.generalContacts.listForUser, isAuthenticated ? {} : "skip");
  const addDepartment = useMutation(api.generalContactDepartments.add);
  const updateDepartment = useMutation(api.generalContactDepartments.update);
  const removeDepartment = useMutation(api.generalContactDepartments.remove);
  const removeContact = useMutation(api.generalContacts.remove);

  const [panelOpen, setPanelOpen] = useState(false);
  const [isAddingDepartment, setIsAddingDepartment] = useState(false);
  const [departmentName, setDepartmentName] = useState("");
  const [savingDepartment, setSavingDepartment] = useState(false);
  const [editingDepartmentId, setEditingDepartmentId] =
    useState<Id<"generalContactDepartments"> | null>(null);
  const [openDepartmentId, setOpenDepartmentId] = useState<Id<"generalContactDepartments"> | null>(
    null
  );

  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Id<"generalContacts">[]>([]);
  const [editingContactId, setEditingContactId] = useState<Id<"generalContacts"> | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [mapOpen, setMapOpen] = useState(false);
  const [engineerDetailsOpen, setEngineerDetailsOpen] = useState(false);
  const [eventsOpen, setEventsOpen] = useState(false);
  const [miscWorksOpen, setMiscWorksOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [stitchOpen, setStitchOpen] = useState(false);
  const [isAddingEngineer, setIsAddingEngineer] = useState(false);
  const [engineerName, setEngineerName] = useState("");
  const [engineerEmail, setEngineerEmail] = useState("");
  const [engineerIdNumber, setEngineerIdNumber] = useState("");
  const [engineerPhone, setEngineerPhone] = useState("");
  const [engineerLicenseNumber, setEngineerLicenseNumber] = useState("");
  const [savingEngineer, setSavingEngineer] = useState(false);

  const engineers = useQuery(api.engineers.listForUser, isAuthenticated ? {} : "skip");
  const addEngineer = useMutation(api.engineers.add);

  const resetEngineerForm = () => {
    setIsAddingEngineer(false);
    setEngineerName("");
    setEngineerEmail("");
    setEngineerIdNumber("");
    setEngineerPhone("");
    setEngineerLicenseNumber("");
  };

  const closeEngineerDetails = () => {
    setEngineerDetailsOpen(false);
    resetEngineerForm();
  };

  const closeEvents = () => {
    setEventsOpen(false);
  };

  const closeMiscWorks = () => {
    setMiscWorksOpen(false);
  };

  const closeReview = () => {
    setReviewOpen(false);
  };

  const closeStitch = () => {
    setStitchOpen(false);
  };

  const handleSaveEngineer = async () => {
    const trimmedName = engineerName.trim();
    if (!trimmedName) return;

    setSavingEngineer(true);
    try {
      await addEngineer({
        name: trimmedName,
        email: engineerEmail.trim(),
        idNumber: engineerIdNumber.trim(),
        phone: engineerPhone.trim(),
        licenseNumber: engineerLicenseNumber.trim(),
      });
      resetEngineerForm();
    } finally {
      setSavingEngineer(false);
    }
  };

  const closePanel = () => {
    setPanelOpen(false);
    setIsAddingDepartment(false);
    setDepartmentName("");
    setEditingDepartmentId(null);
    setOpenDepartmentId(null);
    setIsEditMode(false);
    setSelectedIds([]);
    setEditingContactId(null);
    setSearchQuery("");
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredDepartments = useMemo(() => {
    const list = departments ?? [];
    if (!normalizedSearch) return list;
    const matchingDepartmentIds = new Set(
      (allContacts ?? [])
        .filter((c) => c.name.toLowerCase().includes(normalizedSearch))
        .map((c) => c.departmentId)
    );
    return list.filter(
      (d) => d.name.toLowerCase().includes(normalizedSearch) || matchingDepartmentIds.has(d._id)
    );
  }, [departments, allContacts, normalizedSearch]);

  useEffect(() => {
    if (!normalizedSearch || filteredDepartments.length === 0) return;
    // בפתיחת חיפוש — פותחים מחלקות עם תוצאות כדי לראות את אנשי הקשר
    if (!openDepartmentId || !filteredDepartments.some((d) => d._id === openDepartmentId)) {
      setOpenDepartmentId(filteredDepartments[0]._id);
    }
  }, [normalizedSearch, filteredDepartments, openDepartmentId]);

  const handleSaveDepartment = async () => {
    const trimmed = departmentName.trim();
    if (!trimmed) return;
    setSavingDepartment(true);
    try {
      if (editingDepartmentId) {
        await updateDepartment({ id: editingDepartmentId, name: trimmed });
      } else {
        const id = await addDepartment({ name: trimmed });
        setOpenDepartmentId(id);
      }
      setIsAddingDepartment(false);
      setEditingDepartmentId(null);
      setDepartmentName("");
    } finally {
      setSavingDepartment(false);
    }
  };

  const handleStartEditDepartment = (id: Id<"generalContactDepartments">, name: string) => {
    setIsAddingDepartment(true);
    setEditingDepartmentId(id);
    setDepartmentName(name);
  };

  const handleDeleteDepartment = async (id: Id<"generalContactDepartments">) => {
    if (!window.confirm("האם למחוק את המחלקה ואת כל אנשי הקשר שבה?")) return;
    if (openDepartmentId === id) setOpenDepartmentId(null);
    await removeDepartment({ id });
  };

  const handleToggleEditMode = () => {
    setEditingContactId(null);
    setIsEditMode((prev) => {
      if (prev) {
        setSelectedIds([]);
        return false;
      }
      return true;
    });
  };

  const handleToggleSelection = (id: Id<"generalContacts">) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleStartSelectedContactEdit = () => {
    if (selectedIds.length !== 1 || !allContacts) return;
    const contact = allContacts.find((c) => c._id === selectedIds[0]);
    if (!contact) return;
    setOpenDepartmentId(contact.departmentId);
    setEditingContactId(contact._id);
    setSelectedIds([]);
    setIsEditMode(false);
  };

  const handleDeleteSelectedContacts = async () => {
    if (selectedIds.length === 0) return;
    const confirmMessage =
      selectedIds.length === 1
        ? "האם למחוק את איש הקשר?"
        : `האם למחוק ${selectedIds.length} אנשי קשר?`;
    if (!window.confirm(confirmMessage)) return;
    for (const id of selectedIds) {
      await removeContact({ id });
    }
    setSelectedIds([]);
    setEditingContactId(null);
    setIsEditMode(false);
  };

  return (
    <>
      <div className="fixed left-4 top-[10.5rem] z-30 flex flex-col gap-3">
        <button
          type="button"
          onClick={() => {
            if (panelOpen) {
              closePanel();
            } else {
              closeEngineerDetails();
              closeEvents();
              closeMiscWorks();
              closeReview();
              closeStitch();
              setPanelOpen(true);
            }
          }}
          className={`${squareSideButtonClass} ${
            panelOpen ? "bg-black text-white hover:bg-black/90" : ""
          }`}
          style={panelOpen ? undefined : { backgroundColor: cream }}
          aria-expanded={panelOpen}
        >
          אנשי
          <br />
          קשר
        </button>
        <button
          type="button"
          onClick={() => {
            setMapOpen((prev) => {
              const next = !prev;
              if (next) {
                closePanel();
                closeEngineerDetails();
                closeEvents();
                closeMiscWorks();
                closeReview();
                closeStitch();
              }
              return next;
            });
          }}
          className={`${squareSideButtonClass} ${
            mapOpen ? "bg-black text-white hover:bg-black/90" : ""
          }`}
          style={mapOpen ? undefined : { backgroundColor: cream }}
          aria-label="מפת גושים"
          aria-expanded={mapOpen}
          aria-pressed={mapOpen}
        >
          מפת
          <br />
          גושים
        </button>
        <button
          type="button"
          onClick={() => {
            if (engineerDetailsOpen) {
              closeEngineerDetails();
            } else {
              closePanel();
              closeEvents();
              closeMiscWorks();
              closeReview();
              closeStitch();
              setEngineerDetailsOpen(true);
            }
          }}
          className={`${squareSideButtonClass} ${
            engineerDetailsOpen ? "bg-black text-white hover:bg-black/90" : ""
          }`}
          style={engineerDetailsOpen ? undefined : { backgroundColor: cream }}
          aria-label="פרטי מהנדס"
          aria-expanded={engineerDetailsOpen}
          aria-pressed={engineerDetailsOpen}
        >
          פרטי
          <br />
          מהנדס
        </button>
        <button
          type="button"
          onClick={() => {
            if (eventsOpen) {
              closeEvents();
            } else {
              closePanel();
              closeEngineerDetails();
              closeMiscWorks();
              closeReview();
              closeStitch();
              setMapOpen(false);
              setEventsOpen(true);
            }
          }}
          className={`${squareSideButtonClass} ${
            eventsOpen ? "bg-black text-white hover:bg-black/90" : ""
          }`}
          style={eventsOpen ? undefined : { backgroundColor: cream }}
          aria-label="אירועים"
          aria-expanded={eventsOpen}
          aria-pressed={eventsOpen}
        >
          אירועים
        </button>
        <button
          type="button"
          onClick={() => {
            if (miscWorksOpen) {
              closeMiscWorks();
            } else {
              closePanel();
              closeEngineerDetails();
              closeEvents();
              closeReview();
              closeStitch();
              setMapOpen(false);
              setMiscWorksOpen(true);
            }
          }}
          className={`${squareSideButtonClass} ${
            miscWorksOpen ? "bg-black text-white hover:bg-black/90" : ""
          }`}
          style={miscWorksOpen ? undefined : { backgroundColor: cream }}
          aria-label="עבודות שונות"
          aria-expanded={miscWorksOpen}
          aria-pressed={miscWorksOpen}
        >
          עבודות
          <br />
          שונות
        </button>
        <button
          type="button"
          onClick={() => {
            if (reviewOpen) {
              closeReview();
            } else {
              closePanel();
              closeEngineerDetails();
              closeEvents();
              closeMiscWorks();
              closeStitch();
              setMapOpen(false);
              setReviewOpen(true);
            }
          }}
          className={`${squareSideButtonClass} ${
            reviewOpen ? "bg-black text-white hover:bg-black/90" : ""
          }`}
          style={reviewOpen ? undefined : { backgroundColor: cream }}
          aria-label="ביקורת"
          aria-expanded={reviewOpen}
          aria-pressed={reviewOpen}
        >
          ביקורת
        </button>
        <button
          type="button"
          onClick={() => {
            if (stitchOpen) {
              closeStitch();
            } else {
              closePanel();
              closeEngineerDetails();
              closeEvents();
              closeMiscWorks();
              closeReview();
              setMapOpen(false);
              setStitchOpen(true);
            }
          }}
          className={`${squareSideButtonClass} ${
            stitchOpen ? "bg-black text-white hover:bg-black/90" : ""
          }`}
          style={stitchOpen ? undefined : { backgroundColor: cream }}
          aria-label="חיבור תצלומי אוויר"
          aria-expanded={stitchOpen}
          aria-pressed={stitchOpen}
        >
          תצלומי
          <br />
          אוויר
        </button>
      </div>

      <OutlookEventsPanel open={eventsOpen} onClose={closeEvents} />
      <MiscWorksPanel open={miscWorksOpen} onClose={closeMiscWorks} />
      <ReviewPanel open={reviewOpen} onClose={closeReview} />

      {mapOpen ? <SurveyMapModal open={mapOpen} onClose={() => setMapOpen(false)} /> : null}
      {stitchOpen ? <ImageStitchingTool open={stitchOpen} onClose={closeStitch} /> : null}

      {engineerDetailsOpen && (
        <aside
          className="fixed top-[10.5rem] bottom-4 z-20 w-[30vw] min-w-[240px] max-w-[380px] rounded-2xl border-2 border-black p-5 flex flex-col overflow-hidden shadow-lg"
          style={{ backgroundColor: cream, left: "calc(1rem + 6rem + 0.75rem)" }}
          aria-label="פרטי מהנדס"
          dir="rtl"
        >
          <div className="mb-3 flex flex-col gap-2 shrink-0">
            <div className="flex flex-row items-center justify-between gap-2">
              <h2 className="text-xl font-semibold text-black">פרטי מהנדס</h2>
              <div className="flex flex-row items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetEngineerForm();
                    setIsAddingEngineer(true);
                  }}
                  className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1.5 hover:bg-black/5"
                >
                  הוסף מהנדס
                </button>
                <button
                  type="button"
                  onClick={closeEngineerDetails}
                  className="text-black/70 hover:text-black text-sm"
                  aria-label="סגור"
                >
                  ✕
                </button>
              </div>
            </div>

            {isAddingEngineer && (
              <div className="flex flex-col gap-2 rounded-xl border border-black/20 bg-white px-3 py-2">
                <p className="text-sm font-medium text-black">מהנדס חדש</p>
                <input
                  type="text"
                  value={engineerName}
                  onChange={(e) => setEngineerName(e.target.value)}
                  placeholder="שם"
                  className="w-full rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
                  aria-label="שם"
                />
                <input
                  type="email"
                  value={engineerEmail}
                  onChange={(e) => setEngineerEmail(e.target.value)}
                  placeholder="מייל"
                  className="w-full rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
                  aria-label="מייל"
                  dir="ltr"
                />
                <input
                  type="text"
                  value={engineerIdNumber}
                  onChange={(e) => setEngineerIdNumber(e.target.value)}
                  placeholder='ת"ז'
                  className="w-full rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
                  aria-label='ת"ז'
                  dir="ltr"
                />
                <input
                  type="tel"
                  value={engineerPhone}
                  onChange={(e) => setEngineerPhone(e.target.value)}
                  placeholder="טלפון"
                  className="w-full rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
                  aria-label="טלפון"
                  dir="ltr"
                />
                <input
                  type="text"
                  value={engineerLicenseNumber}
                  onChange={(e) => setEngineerLicenseNumber(e.target.value)}
                  placeholder="מספר רישוי"
                  className="w-full rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
                  aria-label="מספר רישוי"
                  dir="ltr"
                />
                <div className="flex flex-row justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetEngineerForm}
                    className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
                  >
                    ביטול
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveEngineer()}
                    disabled={savingEngineer || !engineerName.trim()}
                    className="rounded-2xl border-2 border-black bg-black text-white text-xs font-medium px-3 py-1 hover:bg-black/90 disabled:opacity-60"
                  >
                    {savingEngineer ? "שומר..." : "שמור"}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto">
            {!isAuthLoaded || (isSignedIn && engineers === undefined) ? (
              <p className="text-sm text-black/50">טוען...</p>
            ) : !isSignedIn ? (
              <p className="text-sm text-black/50">יש להתחבר כדי לראות פרטי מהנדס</p>
            ) : (engineers ?? []).length === 0 && !isAddingEngineer ? (
              <p className="text-sm text-black/50">אין מהנדסים עדיין</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(engineers ?? []).map((engineer) => (
                  <li
                    key={engineer._id}
                    className="flex flex-col gap-1.5 rounded-xl border border-black/20 bg-white px-3 py-2 text-right"
                  >
                    <p className="flex flex-row items-center gap-1.5 text-sm font-semibold text-black">
                      <User className={filledIconClass} fill="currentColor" aria-hidden={true} />
                      {engineer.name}
                    </p>
                    {engineer.email ? (
                      <p className="flex flex-row items-center gap-1.5 text-sm font-semibold text-black">
                        <Mail className={mailIconClass} aria-hidden={true} />
                        <span dir="ltr">{engineer.email}</span>
                        <CopyEmailButton email={engineer.email} />
                      </p>
                    ) : null}
                    {engineer.phone ? (
                      <p className="flex flex-row items-center gap-1.5 text-sm font-semibold text-black">
                        <Phone className={phoneIconClass} fill="currentColor" aria-hidden={true} />
                        <span dir="ltr">{engineer.phone}</span>
                      </p>
                    ) : null}
                    {engineer.idNumber ? (
                      <p className="flex flex-row items-center gap-1.5 text-sm font-semibold text-black">
                        <IdCard className={filledIconClass} aria-hidden={true} />
                        <span dir="ltr">{engineer.idNumber}</span>
                      </p>
                    ) : null}
                    {engineer.licenseNumber ? (
                      <p className="flex flex-row items-center gap-1.5 text-sm font-semibold text-black">
                        <BadgeCheck className={filledIconClass} aria-hidden={true} />
                        <span dir="ltr">{engineer.licenseNumber}</span>
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      )}

      {panelOpen && (
        <aside
          className="fixed top-[10.5rem] bottom-4 z-20 w-[30vw] min-w-[240px] max-w-[380px] rounded-2xl border-2 border-black p-5 flex flex-col overflow-hidden shadow-lg"
          style={{ backgroundColor: cream, left: "calc(1rem + 6rem + 0.75rem)" }}
          aria-label="אנשי קשר"
          dir="rtl"
        >
          <div className="mb-3 flex flex-col gap-2 shrink-0">
            <div className="flex flex-row items-center justify-between gap-2">
              <h2 className="text-xl font-semibold text-black">אנשי קשר</h2>
              <div className="flex flex-row items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingDepartmentId(null);
                    setDepartmentName("");
                    setIsAddingDepartment(true);
                  }}
                  className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1.5 hover:bg-black/5"
                >
                  מחלקה חדשה
                </button>
                <button
                  type="button"
                  onClick={handleToggleEditMode}
                  className={`w-9 h-9 rounded-full border-2 border-black flex items-center justify-center transition-colors ${
                    isEditMode
                      ? "bg-black text-white"
                      : "bg-transparent text-black hover:bg-black/5"
                  }`}
                  aria-label="עריכת אנשי קשר"
                  aria-pressed={isEditMode}
                  title="עריכה"
                >
                  <Pencil className="size-4" aria-hidden={true} />
                </button>
                <button
                  type="button"
                  onClick={closePanel}
                  className="text-black/70 hover:text-black text-sm"
                  aria-label="סגור"
                >
                  ✕
                </button>
              </div>
            </div>

            <label className="sr-only" htmlFor="office-contacts-search">
              חיפוש איש קשר
            </label>
            <input
              id="office-contacts-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="חיפוש איש קשר..."
              className="w-full rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-3 py-1.5 placeholder:text-black/50 focus:outline-none focus:ring-2 focus:ring-black/20"
              aria-label="חיפוש איש קשר"
              dir="rtl"
            />

            {isEditMode && selectedIds.length > 0 && !editingContactId && (
              <div className="flex flex-row items-center justify-between gap-2 rounded-xl border border-black/20 bg-white/70 px-3 py-2">
                <span className="text-sm text-black/70">נבחרו {selectedIds.length}</span>
                <div className="flex flex-row items-center gap-2">
                  {selectedIds.length === 1 && (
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

            {isAddingDepartment && (
              <div className="flex flex-col gap-2 rounded-xl border border-black/20 bg-white px-3 py-2">
                <label htmlFor="new-department-name" className="text-sm font-medium text-black">
                  {editingDepartmentId ? "עריכת מחלקה" : "מחלקה חדשה"}
                </label>
                <input
                  id="new-department-name"
                  type="text"
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  placeholder="לדוגמה: עירייה, משרד, ספקים..."
                  className="w-full rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
                />
                <div className="flex flex-row justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingDepartment(false);
                      setEditingDepartmentId(null);
                      setDepartmentName("");
                    }}
                    className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
                  >
                    ביטול
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveDepartment()}
                    disabled={savingDepartment || !departmentName.trim()}
                    className="rounded-2xl border-2 border-black bg-black text-white text-xs font-medium px-3 py-1 hover:bg-black/90 disabled:opacity-60"
                  >
                    {savingDepartment ? "שומר..." : "שמור"}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-auto" dir="ltr">
            <div className="flex flex-col gap-2" dir="rtl">
              {!isAuthLoaded || (isSignedIn && departments === undefined) ? (
                <p className="text-sm text-black/60 text-center py-2">טוען...</p>
              ) : !isSignedIn ? (
                <p className="text-sm text-black/60 text-center py-2">
                  יש להתחבר כדי לראות אנשי קשר
                </p>
              ) : (departments ?? []).length === 0 && !isAddingDepartment ? (
                <p className="text-sm text-black/60 text-center py-2">
                  אין מחלקות עדיין — לחץ על &quot;מחלקה חדשה&quot;
                </p>
              ) : filteredDepartments.length === 0 ? (
                <p className="text-sm text-black/60 text-center py-2">לא נמצאו תוצאות לחיפוש</p>
              ) : (
                filteredDepartments.map((department) => {
                  const isOpen = openDepartmentId === department._id;
                  return (
                    <div
                      key={department._id}
                      className="rounded-xl border border-black/20 bg-white/80 overflow-hidden"
                    >
                      <div className="flex flex-row items-center gap-1 px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenDepartmentId((prev) =>
                              prev === department._id ? null : department._id
                            )
                          }
                          className="flex-1 min-w-0 flex flex-row items-center gap-2 text-right px-1 py-1 hover:bg-black/5 rounded-lg"
                          aria-expanded={isOpen}
                        >
                          {isOpen ? (
                            <ChevronDown className="size-4 shrink-0" aria-hidden={true} />
                          ) : (
                            <ChevronLeft className="size-4 shrink-0" aria-hidden={true} />
                          )}
                          <span className="font-semibold text-sm text-black truncate">
                            {department.name}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEditDepartment(department._id, department.name)}
                          className="text-xs text-black/60 hover:text-black px-2 py-1 rounded-md hover:bg-black/5"
                          aria-label={`ערוך מחלקה ${department.name}`}
                        >
                          ערוך
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteDepartment(department._id)}
                          className="text-xs text-red-700 hover:text-red-900 px-2 py-1 rounded-md hover:bg-red-50"
                          aria-label={`מחק מחלקה ${department.name}`}
                        >
                          מחק
                        </button>
                      </div>
                      {isOpen && (
                        <div className="border-t border-black/10 px-2 py-2">
                          <DepartmentContacts
                            departmentId={department._id}
                            isEditMode={isEditMode}
                            selectedIds={selectedIds}
                            onToggleSelection={handleToggleSelection}
                            editingId={
                              editingContactId &&
                              allContacts?.find((c) => c._id === editingContactId)?.departmentId ===
                                department._id
                                ? editingContactId
                                : null
                            }
                            onResetEdit={() => setEditingContactId(null)}
                            searchQuery={searchQuery}
                          />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
