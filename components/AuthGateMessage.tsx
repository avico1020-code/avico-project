"use client";

import { useAuth } from "@clerk/nextjs";
import { useConvexAuth } from "convex/react";
import { useEffect, useState } from "react";
import { useSignInOpen } from "@/components/SignInOpenContext";

type AuthGateMessageProps = {
  /** הודעה כשצריך להתחבר */
  signedOutMessage: string;
  /** הודעה בזמן טעינה רגילה */
  loadingMessage?: string;
};

/**
 * מציג מצב אימות בלי להיתקע לנצח על "טוען...":
 * - לא מחכים ל-Convex כש-Clerk כבר יודע שהמשתמש מנותק
 * - אחרי כמה שניות של תקיעה מציגים הודעת עזרה / כפתור התחברות
 */
export function useAuthGate(timeoutMs = 4000) {
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { isAuthenticated, isLoading: isConvexAuthLoading } = useConvexAuth();
  const [timedOut, setTimedOut] = useState(false);

  const waitingForClerk = !isAuthLoaded;
  const waitingForConvex = Boolean(isAuthLoaded && isSignedIn && isConvexAuthLoading);
  const rawLoading = waitingForClerk || waitingForConvex;

  useEffect(() => {
    if (!rawLoading) {
      setTimedOut(false);
      return;
    }
    const timer = window.setTimeout(() => setTimedOut(true), timeoutMs);
    return () => window.clearTimeout(timer);
  }, [rawLoading, timeoutMs]);

  const isLoading = rawLoading && !timedOut;
  const needsSignIn = Boolean(
    (isAuthLoaded && !isSignedIn) ||
      (isAuthLoaded && isSignedIn && !isConvexAuthLoading && !isAuthenticated) ||
      (timedOut && !isAuthenticated)
  );

  return {
    isLoading,
    needsSignIn,
    timedOut: rawLoading && timedOut,
    isAuthenticated: Boolean(isAuthenticated && isSignedIn),
  };
}

export function AuthGateMessage({
  signedOutMessage,
  loadingMessage = "טוען...",
}: AuthGateMessageProps) {
  const { isLoading, needsSignIn, timedOut } = useAuthGate();
  const { openSignIn } = useSignInOpen();

  if (timedOut) {
    return (
      <div className="text-sm text-black/70 text-center py-2 px-2 flex flex-col gap-2 items-center">
        <p>הטעינה לוקחת יותר מדי זמן.</p>
        <p>
          ודאו שרצים <span className="font-semibold">bunx convex dev</span> ו־
          <span className="font-semibold">bun dev</span>, ואז רעננו.
        </p>
        <button
          type="button"
          onClick={openSignIn}
          className="rounded-2xl border-2 border-black bg-black text-white px-4 py-2 text-sm font-medium hover:bg-black/90"
        >
          התחברות
        </button>
      </div>
    );
  }

  if (needsSignIn) {
    return (
      <div className="text-sm text-black/70 text-center py-2 px-2 flex flex-col gap-2 items-center">
        <p>{signedOutMessage}</p>
        <button
          type="button"
          onClick={openSignIn}
          className="rounded-2xl border-2 border-black bg-black text-white px-4 py-2 text-sm font-medium hover:bg-black/90"
        >
          התחברות
        </button>
      </div>
    );
  }

  if (isLoading) {
    return <p className="text-black/60 text-sm text-center py-2">{loadingMessage}</p>;
  }

  return null;
}
