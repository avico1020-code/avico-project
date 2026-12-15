"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import dynamic from "next/dynamic";

const SignInModal = dynamic(() => import("@/components/SignInModal"), {
  ssr: false,
});

type SignInOpenContextValue = {
  openSignIn: () => void;
};

const SignInOpenContext = createContext<SignInOpenContextValue | null>(null);

export function SignInOpenProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  const openSignIn = useCallback(() => setOpen(true), []);

  const value = useMemo(() => ({ openSignIn }), [openSignIn]);

  return (
    <SignInOpenContext.Provider value={value}>
      {children}
      {/* נטען רק כשפותחים – מונע תקיעות OAuth/Clerk בטעינת הדף */}
      {open ? <SignInModal open={open} onOpenChange={setOpen} /> : null}
    </SignInOpenContext.Provider>
  );
}

export function useSignInOpen() {
  const ctx = useContext(SignInOpenContext);
  if (!ctx) {
    throw new Error("useSignInOpen must be used within SignInOpenProvider");
  }
  return ctx;
}
