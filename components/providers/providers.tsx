"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import type React from "react";
import { ClerkBootFix } from "@/components/ClerkBootFix";
import { NotebookFocusProvider } from "@/components/NotebookFocusContext";
import { OpenProjectsProvider } from "@/components/OpenProjectsContext";
import { SignInOpenProvider } from "@/components/SignInOpenContext";
import { UserSync } from "@/components/UserSync";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
if (!convexUrl) {
  throw new Error("חסר NEXT_PUBLIC_CONVEX_URL ב-.env.local");
}
const convex = new ConvexReactClient(convexUrl);

interface ProvidersProps {
  children: React.ReactNode;
}

function ConvexClientProvider({ children }: { children: React.ReactNode }) {
  return (
    <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
      <SignInOpenProvider>
        <ClerkBootFix />
        <UserSync />
        <OpenProjectsProvider>
          <NotebookFocusProvider>{children}</NotebookFocusProvider>
        </OpenProjectsProvider>
      </SignInOpenProvider>
    </ConvexProviderWithClerk>
  );
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ClerkProvider
      publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY!}
      afterSignOutUrl="/"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
    >
      <ConvexClientProvider>{children}</ConvexClientProvider>
    </ClerkProvider>
  );
}
