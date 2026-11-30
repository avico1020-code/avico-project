"use client";

import { useAuth } from "@clerk/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const cream = "#FFFDF7";

type MiscWorksPanelProps = {
  open: boolean;
  onClose: () => void;
};

export function MiscWorksPanel({ open, onClose }: MiscWorksPanelProps) {
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { isAuthenticated, isLoading: isConvexAuthLoading } = useConvexAuth();
  const works = useQuery(api.miscWorks.listForUser, isAuthenticated ? {} : "skip");
  const addWork = useMutation(api.miscWorks.add);
  const updateWork = useMutation(api.miscWorks.update);

  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<Id<"miscWorks"> | null>(null);
  const [isEditPickMode, setIsEditPickMode] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<Id<"miscWorks"> | null>(null);

  if (!open) return null;

  const resetForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setIsEditPickMode(false);
    setTitle("");
    setBody("");
  };

  const startAdd = () => {
    setExpandedId(null);
    setEditingId(null);
    setIsEditPickMode(false);
    setTitle("");
    setBody("");
    setIsAdding(true);
  };

  const startEditPick = () => {
    setIsAdding(false);
    setEditingId(null);
    setTitle("");
    setBody("");
    setIsEditPickMode(true);
  };

  const openEditForm = (work: { _id: Id<"miscWorks">; title: string; body: string }) => {
    setIsAdding(false);
    setIsEditPickMode(false);
    setExpandedId(null);
    setEditingId(work._id);
    setTitle(work.title);
    setBody(work.body);
  };

  const handleSave = async () => {
    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    if (!trimmedTitle || !trimmedBody) return;

    setSaving(true);
    try {
      if (editingId) {
        await updateWork({ id: editingId, title: trimmedTitle, body: trimmedBody });
      } else {
        await addWork({ title: trimmedTitle, body: trimmedBody });
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const toggleExpand = (id: Id<"miscWorks">) => {
    if (isEditPickMode && works) {
      const work = works.find((w) => w._id === id);
      if (work) {
        openEditForm(work);
        return;
      }
    }
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const showForm = isAdding || editingId !== null;
  const canUseActions = isSignedIn && isAuthenticated;

  return (
    <aside
      className="fixed top-[10.5rem] bottom-4 z-20 w-[30vw] min-w-[240px] max-w-[380px] rounded-2xl border-2 border-black p-5 flex flex-col overflow-hidden shadow-lg"
      style={{
        backgroundColor: cream,
        left: "calc(6rem + 1.5rem)",
      }}
      aria-label="עבודות שונות"
      dir="rtl"
    >
      <div className="mb-3 flex flex-row items-center justify-between gap-2 shrink-0">
        <h2 className="text-xl font-semibold text-black">עבודות שונות</h2>
        <button
          type="button"
          onClick={onClose}
          className="text-black/70 hover:text-black text-sm"
          aria-label="סגור"
        >
          ✕
        </button>
      </div>

      <div className="mb-3 shrink-0 flex flex-row gap-2">
        <button
          type="button"
          onClick={startAdd}
          disabled={!canUseActions}
          className="flex-1 rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-4 py-2 hover:bg-black/5 transition-colors disabled:opacity-50"
        >
          הוסף עבודה
        </button>
        <button
          type="button"
          onClick={startEditPick}
          disabled={!canUseActions || !works?.length}
          className={`flex-1 rounded-2xl border-2 border-black text-sm font-medium px-4 py-2 transition-colors disabled:opacity-50 ${
            isEditPickMode ? "bg-black text-white" : "bg-transparent text-black hover:bg-black/5"
          }`}
        >
          עריכה
        </button>
      </div>

      {isEditPickMode && <p className="mb-2 text-xs text-black/60 shrink-0">בחרו עבודה לעריכה</p>}

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2">
        {showForm && (
          <div className="flex flex-col gap-2 rounded-xl border border-black/20 bg-white px-3 py-2 shrink-0">
            <label className="text-xs text-black/60" htmlFor="misc-work-title">
              כותרת
            </label>
            <input
              id="misc-work-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border-2 border-black bg-transparent px-3 py-1.5 text-sm text-black"
              placeholder="כותרת העבודה"
              dir="rtl"
            />
            <label className="text-xs text-black/60" htmlFor="misc-work-body">
              מלל
            </label>
            <textarea
              id="misc-work-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={4}
              className="rounded-xl border-2 border-black bg-transparent px-3 py-1.5 text-sm text-black resize-y min-h-[5rem]"
              placeholder="פרטי העבודה..."
              dir="rtl"
            />
            <div className="flex flex-row gap-2 justify-end">
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="rounded-2xl border-2 border-black px-3 py-1 text-xs hover:bg-black/5"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || !title.trim() || !body.trim()}
                className="rounded-2xl border-2 border-black bg-black text-white px-3 py-1 text-xs disabled:opacity-50"
              >
                {saving ? "שומר..." : "שמור"}
              </button>
            </div>
          </div>
        )}

        {!isAuthLoaded || isConvexAuthLoading ? (
          <p className="text-sm text-black/50 text-center py-2">טוען...</p>
        ) : !isSignedIn || !isAuthenticated ? (
          <p className="text-sm text-black/60 text-center py-2">יש להתחבר כדי לראות עבודות</p>
        ) : works === undefined ? (
          <p className="text-sm text-black/50 text-center py-2">טוען...</p>
        ) : works.length === 0 && !showForm ? (
          <p className="text-sm text-black/50 text-center py-2">אין עבודות עדיין</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {works.map((work) => {
              const isExpanded = expandedId === work._id;
              return (
                <li
                  key={work._id}
                  className="rounded-xl border border-black/20 bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(work._id)}
                    className="w-full text-right px-3 py-2.5 hover:bg-black/5 transition-colors"
                    aria-expanded={isExpanded}
                  >
                    <span className="font-semibold text-sm text-black">{work.title}</span>
                  </button>
                  {isExpanded && !isEditPickMode && (
                    <div className="border-t border-black/10 px-3 py-2.5">
                      <p className="text-sm text-black/80 whitespace-pre-wrap">{work.body}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
