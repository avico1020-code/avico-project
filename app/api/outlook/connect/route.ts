import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getAuthorizeUrl, signOAuthState } from "@/lib/outlookOAuth";

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.redirect(
      new URL("/?outlook=signin", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000")
    );
  }

  try {
    if (!process.env.MICROSOFT_CLIENT_ID || !process.env.MICROSOFT_CLIENT_SECRET) {
      return NextResponse.redirect(
        new URL("/?outlook=config", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000")
      );
    }

    const state = signOAuthState(userId);
    return NextResponse.redirect(getAuthorizeUrl(state));
  } catch (error) {
    console.error("Outlook connect error:", error);
    return NextResponse.redirect(
      new URL("/?outlook=error", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000")
    );
  }
}
