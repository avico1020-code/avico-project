"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

type CopyEmailButtonProps = {
  email: string;
  className?: string;
};

export function CopyEmailButton({ email, className = "" }: CopyEmailButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const value = email.trim();
    if (!value) return;

    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // fallback for environments without clipboard permission
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "absolute";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <button
      type="button"
      onClick={(e) => void handleCopy(e)}
      className={`inline-flex size-4 shrink-0 items-center justify-center rounded-sm text-black/70 hover:bg-black/5 hover:text-black transition-colors ${className}`}
      aria-label={copied ? "המייל הועתק" : `העתק מייל ${email}`}
      title={copied ? "הועתק" : "העתק מייל"}
    >
      {copied ? (
        <Check className="size-3.5 text-green-700" aria-hidden={true} />
      ) : (
        <Copy className="size-3.5" aria-hidden={true} />
      )}
    </button>
  );
}
