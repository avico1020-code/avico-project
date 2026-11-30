import { auth } from "@clerk/nextjs/server";
import { fetchMutation } from "convex/nextjs";
import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { encryptSecret } from "@/lib/outlookCrypto";
import {
  exchangeCodeForTokens,
  fetchMicrosoftProfile,
  getAppOrigin,
  verifyOAuthState,
} from "@/lib/outlookOAuth";

export async function GET(request: Request) {
  const origin = getAppOrigin();
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(`${origin}/?outlook=denied`);
  }

  if (!code || !state) {
    return NextResponse.redirect(`${origin}/?outlook=error`);
  }

  try {
    const { userId, getToken } = await auth();
    if (!userId) {
      return NextResponse.redirect(`${origin}/?outlook=signin`);
    }

    const { clerkId } = verifyOAuthState(state);
    if (clerkId !== userId) {
      return NextResponse.redirect(`${origin}/?outlook=error`);
    }

    const tokens = await exchangeCodeForTokens(code);
    if (!tokens.refresh_token) {
      return NextResponse.redirect(`${origin}/?outlook=norefresh`);
    }

    const profile = await fetchMicrosoftProfile(tokens.access_token);
    const msAccountEmail = profile.mail || profile.userPrincipalName || "outlook";

    const encryptedRefreshToken = await encryptSecret(tokens.refresh_token);
    const encryptedAccessToken = await encryptSecret(tokens.access_token);
    const accessTokenExpiresAt = Date.now() + tokens.expires_in * 1000;

    const convexToken = await getToken({ template: "convex" });
    if (!convexToken) {
      return NextResponse.redirect(`${origin}/?outlook=convexauth`);
    }

    await fetchMutation(
      api.outlook.saveConnection,
      {
        msAccountEmail,
        encryptedRefreshToken,
        encryptedAccessToken,
        accessTokenExpiresAt,
      },
      { token: convexToken }
    );

    return NextResponse.redirect(`${origin}/?outlook=connected`);
  } catch (error) {
    console.error("Outlook callback error:", error);
    return NextResponse.redirect(`${origin}/?outlook=error`);
  }
}
