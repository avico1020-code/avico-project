"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { useNotebookFocus } from "@/components/NotebookFocusContext";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const cream = "#FFFDF7";

type OpenTasksListPanelProps = {
  open: boolean;
  onClose: () => void;
};

export function OpenTasksListPanel({ open, onClose }: OpenTasksListPanelProps) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { requestOpenTask } = useNotebookFocus();
  const projects = useQuery(
    api.notebookTaskEntries.listProjectsWithTasks,
    isAuthenticated && open ? {} : "skip"
  );
  const setEntryCompleted = useMutation(api.notebookTaskEntries.setCompleted);
  const setSubtaskCompleted = useMutation(api.notebookTaskEntries.setSubtaskCompleted);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  if (!open) return null;

  const handleOpenProject = (taskId: string) => {
    requestOpenTask(taskId as Id<"notebookTasks">);
  };

  const handleMarkDone = async (
    projectTaskId: string,
    entryId: string,
    subtaskIndex: number | null
  ) => {
    const key = `${entryId}:${subtaskIndex ?? "all"}`;
    setTogglingKey(key);
    try {
      if (subtaskIndex === null) {
        await setEntryCompleted({
          id: entryId as Id<"notebookTaskEntries">,
          completed: true,
        });
      } else {
        await setSubtaskCompleted({
          id: entryId as Id<"notebookTaskEntries">,
          index: subtaskIndex,
          completed: true,
        });
      }
      requestOpenTask(projectTaskId as Id<"notebookTasks">);
    } finally {
      setTogglingKey(null);
    }
  };

  return (
    <aside
      className="fixed left-1/2 -translate-x-1/2 z-50 w-[min(92vw,520px)] max-h-[min(70vh,560px)] rounded-2xl border-2 border-black p-5 flex flex-col overflow-hidden shadow-lg"
      style={{
        backgroundColor: cream,
        top: "9.5rem",
      }}
      aria-label="רשימת פרויקטים ומשימות"
      dir="rtl"
      role="dialog"
    >
      <div className="mb-3 flex flex-row items-center justify-between gap-2 shrink-0">
        <h2 className="text-xl font-semibold text-black">פרויקטים ומשימות</h2>
        <button
          type="button"
          onClick={onClose}
          className="text-black/70 hover:text-black text-sm"
          aria-label="סגור"
        >
          ✕
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3">
        {isLoading || !isAuthenticated ? (
          <p className="text-sm text-black/50 text-center py-2">טוען...</p>
        ) : projects === undefined ? (
          <p className="text-sm text-black/50 text-center py-2">טוען...</p>
        ) : projects.length === 0 ? (
          <p className="text-sm text-black/50 text-center py-2">אין פרויקטים עם משימות פתוחות</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {projects.map((project) => (
              <li
                key={project.taskId}
                className="rounded-xl border border-black/20 bg-white px-3 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => handleOpenProject(project.taskId)}
                  className="w-full text-right font-bold text-sm text-black hover:underline mb-1.5"
                >
                  {project.projectName}
                </button>
                {project.tasks.length === 0 ? (
                  <p className="text-xs text-black/40 pr-1">אין משימות</p>
                ) : (
                  <ul className="flex flex-col gap-1.5 pr-1">
                    {project.tasks.map((task) => {
                      const rowKey = `${task.entryId}:${task.subtaskIndex ?? "all"}`;
                      const isToggling = togglingKey === rowKey;
                      return (
                        <li
                          key={rowKey}
                          className="flex flex-row items-start justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => handleOpenProject(project.taskId)}
                            className="flex-1 min-w-0 text-right text-sm leading-relaxed text-black/80 hover:bg-black/5 rounded-md px-1 -mx-1 transition-colors"
                          >
                            • {task.text}
                          </button>
                          <label className="shrink-0 inline-flex items-center gap-1.5 text-xs font-medium text-black cursor-pointer select-none pt-0.5">
                            <input
                              type="checkbox"
                              checked={false}
                              disabled={isToggling}
                              onChange={() =>
                                void handleMarkDone(project.taskId, task.entryId, task.subtaskIndex)
                              }
                              className="size-4 accent-black"
                              aria-label={`סמן כבוצע: ${task.text}`}
                            />
                            בוצע
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
