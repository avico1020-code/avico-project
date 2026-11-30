"use client";

import { useAuth } from "@clerk/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const cream = "#FFFDF7";
const noteYellow = "#FEF08A";

export function NotesPanel() {
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { isAuthenticated, isLoading: isConvexAuthLoading } = useConvexAuth();
  const notes = useQuery(api.stickyNotes.listForUser, isAuthenticated ? {} : "skip");
  const addNote = useMutation(api.stickyNotes.add);
  const updateNote = useMutation(api.stickyNotes.update);
  const setNoteCompleted = useMutation(api.stickyNotes.setCompleted);
  const removeNote = useMutation(api.stickyNotes.remove);

  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<Id<"stickyNotes"> | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const handleStartAdd = () => {
    setEditingId(null);
    setEditDraft("");
    setDraft("");
    setIsAdding(true);
  };

  const handleCancelAdd = () => {
    setIsAdding(false);
    setDraft("");
  };

  const handleSave = async () => {
    const trimmed = draft.trim();
    if (!trimmed) return;

    setSaving(true);
    try {
      await addNote({ text: trimmed });
      setIsAdding(false);
      setDraft("");
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (id: Id<"stickyNotes">, text: string) => {
    setIsAdding(false);
    setDraft("");
    setEditingId(id);
    setEditDraft(text);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditDraft("");
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    const trimmed = editDraft.trim();
    if (!trimmed) return;

    setSavingEdit(true);
    try {
      await updateNote({ id: editingId, text: trimmed });
      setEditingId(null);
      setEditDraft("");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleCompleted = async (id: Id<"stickyNotes">, currentlyCompleted: boolean) => {
    await setNoteCompleted({ id, completed: !currentlyCompleted });
  };

  const handleDelete = async (id: Id<"stickyNotes">) => {
    if (!window.confirm("האם למחוק את הפתק?")) return;
    if (editingId === id) {
      setEditingId(null);
      setEditDraft("");
    }
    await removeNote({ id });
  };

  return (
    <aside
      className="fixed top-[10.5rem] bottom-4 z-20 w-[30vw] min-w-[220px] max-w-[380px] rounded-2xl border-2 border-black p-5 flex flex-col overflow-hidden"
      style={{
        backgroundColor: cream,
        right: "calc(min(30vw, 380px) + 2rem)",
      }}
      aria-label="פתקים"
      dir="rtl"
    >
      <div className="mb-4 flex flex-row items-center justify-between gap-2 shrink-0">
        <h2 className="text-xl font-semibold text-black">פתקים</h2>
        <button
          type="button"
          onClick={handleStartAdd}
          className="w-9 h-9 rounded-full border-2 border-black bg-transparent text-black text-xl font-semibold leading-none flex items-center justify-center hover:bg-black/5 transition-colors shrink-0"
          aria-label="הוסף פתק"
          title="הוסף פתק"
        >
          +
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2">
        {isAdding && (
          <div className="flex flex-col gap-2 rounded-xl border border-black/20 bg-white px-3 py-2">
            <label htmlFor="new-sticky-note" className="text-sm font-medium text-black">
              פתק חדש
            </label>
            <textarea
              id="new-sticky-note"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              className="w-full resize-y min-h-[3rem] rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20"
              placeholder="כתוב פתק..."
            />
            <div className="flex flex-row justify-end gap-2">
              <button
                type="button"
                onClick={handleCancelAdd}
                className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || !draft.trim()}
                className="rounded-2xl border-2 border-black bg-black text-white text-xs font-medium px-3 py-1 hover:bg-black/90 disabled:opacity-60"
              >
                {saving ? "שומר..." : "שמור"}
              </button>
            </div>
          </div>
        )}

        {!isAuthLoaded || isConvexAuthLoading ? (
          <p className="text-black/60 text-sm text-center py-2">טוען...</p>
        ) : !isSignedIn || !isAuthenticated ? (
          <p className="text-black/60 text-sm text-center py-2">יש להתחבר כדי לראות פתקים</p>
        ) : notes === undefined ? (
          <p className="text-black/60 text-sm text-center py-2">טוען...</p>
        ) : (notes ?? []).length === 0 && !isAdding ? (
          <p className="text-black/60 text-sm text-center py-2">אין פתקים עדיין</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {(notes ?? []).map((note) => {
              const isCompleted = note.completed === true;
              return (
                <li key={note._id} className="flex flex-col gap-2">
                  {editingId === note._id ? (
                    <>
                      <textarea
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        rows={3}
                        className="w-full resize-y min-h-[3rem] rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm font-semibold text-black focus:outline-none focus:ring-2 focus:ring-black/20"
                      />
                      <div className="flex flex-row justify-end gap-2">
                        <button
                          type="button"
                          onClick={handleCancelEdit}
                          className="rounded-2xl border-2 border-black bg-transparent text-black text-xs font-medium px-3 py-1 hover:bg-black/5"
                        >
                          ביטול
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit()}
                          disabled={savingEdit || !editDraft.trim()}
                          className="rounded-2xl border-2 border-black bg-black text-white text-xs font-medium px-3 py-1 hover:bg-black/90 disabled:opacity-60"
                        >
                          {savingEdit ? "שומר..." : "שמור"}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div
                      className="group flex flex-row items-start justify-between gap-2 rounded-md px-2 py-1.5"
                      style={{ backgroundColor: noteYellow }}
                    >
                      <button
                        type="button"
                        onClick={() => void handleToggleCompleted(note._id, isCompleted)}
                        className={`flex-1 min-w-0 text-right text-sm font-semibold whitespace-pre-wrap break-words ${
                          isCompleted ? "text-black/50 line-through" : "text-black"
                        }`}
                        aria-pressed={isCompleted}
                        aria-label={isCompleted ? "בטל סימון בוצע" : "סמן כבוצע"}
                      >
                        {note.text}
                      </button>
                      <div className="flex flex-row items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(note._id, note.text)}
                          className="text-black/50 hover:text-black p-0.5"
                          aria-label="ערוך פתק"
                          title="ערוך"
                        >
                          <Pencil className="size-3.5" aria-hidden={true} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(note._id)}
                          className="text-black/40 hover:text-red-700 text-xs px-0.5"
                          aria-label="מחק פתק"
                          title="מחק"
                        >
                          ✕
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
    </aside>
  );
}
