"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const cream = "#FFFDF7";

/** סטטוס שמפעיל את ההודעה על הורדת תוכניות חתומות */
export const SIGNED_PROTOCOL_STATUS = "פרוטוקול חתום";

type SignedPlansDownloadPromptProps = {
  taskId: Id<"notebookTasks">;
  onClose: () => void;
  onAnswered?: (answer: "downloaded" | "remind") => void;
};

export function SignedPlansDownloadPrompt({
  taskId,
  onClose,
  onAnswered,
}: SignedPlansDownloadPromptProps) {
  const respond = useMutation(api.notebookTasks.respondSignedPlansDownload);
  const [saving, setSaving] = useState(false);

  const handleAnswer = async (answer: "downloaded" | "remind") => {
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
        aria-labelledby="signed-plans-download-prompt-title"
        dir="rtl"
      >
        <h3
          id="signed-plans-download-prompt-title"
          className="text-xl font-semibold text-black text-center"
        >
          הורד תוכניות חתומות
        </h3>
        <div className="flex flex-row justify-center gap-3">
          <button
            type="button"
            onClick={() => void handleAnswer("downloaded")}
            disabled={saving}
            className="rounded-2xl border-2 border-black bg-black text-white text-sm font-medium px-5 py-2 hover:bg-black/90 disabled:opacity-60"
          >
            תוכניות ירדו
          </button>
          <button
            type="button"
            onClick={() => void handleAnswer("remind")}
            disabled={saving}
            className="rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-5 py-2 hover:bg-black/5 disabled:opacity-60"
          >
            הזכר לי
          </button>
        </div>
      </div>
    </div>
  );
}
