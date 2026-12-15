import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Pass-through בלבד.
 * clerkMiddleware תוקע את השרת (מאות חיבורים / timeout) בסביבה הזו.
 * האימות נשאר ב־AuthGate + ClerkProvider בצד הלקוח.
 */
export function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
