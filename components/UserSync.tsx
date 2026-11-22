"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { useEffect, useRef } from "react";
import { api } from "@/convex/_generated/api";

/**
 * מסנכרן את המשתמש המחובר מ-Clerk לטבלת users ב-Convex.
 * רץ פעם אחת לכל session אחרי שהאימות נטען.
 */
export function UserSync() {
  const { isSignedIn, isLoaded, userId } = useAuth();
  const createOrUpdateUser = useMutation(api.users.createOrUpdateUser);
  const syncedForUser = useRef<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) {
      if (!isSignedIn) {
        syncedForUser.current = null;
      }
      return;
    }

    if (syncedForUser.current === userId) {
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        await createOrUpdateUser({});
        if (!cancelled) {
          syncedForUser.current = userId;
        }
      } catch {
        // נכשל בשקט – ניסיון חוזר בטעינה הבאה
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, userId, createOrUpdateUser]);

  return null;
}
