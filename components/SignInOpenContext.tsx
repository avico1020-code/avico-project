"use client";

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import SignInModal from "@/components/SignInModal";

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
      <SignInModal open={open} onOpenChange={setOpen} />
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
