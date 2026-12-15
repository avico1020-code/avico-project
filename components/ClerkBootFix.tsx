"use client";

import { useEffect } from "react";

/**
 * מנקה פרמטרי handshake/OAuth תקועים מ־Clerk שגורמים לכרום
 * להישאר על «נטענת...» בלי להציג את הדף.
 */
export function ClerkBootFix() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const url = new URL(window.location.href);
    let dirty = false;
    for (const key of [...url.searchParams.keys()]) {
      if (key.startsWith("__clerk") || key === "suffixed_cookies") {
        url.searchParams.delete(key);
        dirty = true;
      }
    }

    if (dirty) {
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  return null;
}
