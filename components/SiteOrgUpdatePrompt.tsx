"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const cream = "#FFFDF7";

/** סטטוס שממנו יציאה מפעילה את ההודעה על עדכון לארגון אתר */
export const TRAFFIC_DEPT_SIGNATURE_STATUS = "סבב חתימות-אגף תנועה";

type SiteOrgUpdatePromptProps = {
  taskId: Id<"notebookTasks">;
  onClose: () => void;
  onAnswered?: (answer: "sent" | "notSent") => void;
};

export function SiteOrgUpdatePrompt({ taskId, onClose, onAnswered }: SiteOrgUpdatePromptProps) {
  const respond = useMutation(api.notebookTasks.respondSiteOrganizationUpdate);
  const [saving, setSaving] = useState(false);

  const handleAnswer = async (answer: "sent" | "notSent") => {
    setSaving(true);
    try {
      await respond({ id: taskId, answer });
      onAnswered?.(answer);
      onClose();
    } catch {
      // משאירים פתוח לניסיון חוזר
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      role="presentation"
    >
      <div
        className="w-full max-w-sm rounded-2xl border-2 border-black p-5 flex flex-col gap-5 shadow-lg"
        style={{ backgroundColor: cream }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="site-org-update-prompt-title"
        dir="rtl"
      >
        <h3
          id="site-org-update-prompt-title"
          className="text-xl font-semibold text-black text-center"
        >
          שלח עדכון לארגון אתר
        </h3>
        <div className="flex flex-row justify-center gap-3">
          <button
            type="button"
            onClick={() => void handleAnswer("sent")}
            disabled={saving}
            className="rounded-2xl border-2 border-black bg-black text-white text-sm font-medium px-6 py-2 hover:bg-black/90 disabled:opacity-60"
          >
            נשלח
          </button>
          <button
            type="button"
            onClick={() => void handleAnswer("notSent")}
            disabled={saving}
            className="rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-6 py-2 hover:bg-black/5 disabled:opacity-60"
          >
            לא נשלח
          </button>
        </div>
      </div>
    </div>
  );
}
