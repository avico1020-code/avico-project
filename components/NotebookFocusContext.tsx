"use client";

import { createContext, type ReactNode, useCallback, useContext, useState } from "react";
import type { Id } from "@/convex/_generated/dataModel";

type NotebookFocusContextValue = {
  focusTaskId: Id<"notebookTasks"> | null;
  requestOpenTask: (id: Id<"notebookTasks">) => void;
  clearFocus: () => void;
};

const NotebookFocusContext = createContext<NotebookFocusContextValue | null>(null);

export function NotebookFocusProvider({ children }: { children: ReactNode }) {
  const [focusTaskId, setFocusTaskId] = useState<Id<"notebookTasks"> | null>(null);

  const requestOpenTask = useCallback((id: Id<"notebookTasks">) => {
    setFocusTaskId(id);
  }, []);

  const clearFocus = useCallback(() => {
    setFocusTaskId(null);
  }, []);

  return (
    <NotebookFocusContext.Provider value={{ focusTaskId, requestOpenTask, clearFocus }}>
      {children}
    </NotebookFocusContext.Provider>
  );
}

export function useNotebookFocus() {
  const ctx = useContext(NotebookFocusContext);
  if (!ctx) {
    throw new Error("useNotebookFocus must be used within NotebookFocusProvider");
  }
  return ctx;
}
