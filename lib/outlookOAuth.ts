import { createHmac, timingSafeEqual } from "node:crypto";

export const OUTLOOK_SCOPES = [
  "openid",
  "profile",
  "email",
  "offline_access",
  "User.Read",
  "Calendars.ReadWrite",
].join(" ");

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

export function getMicrosoftTenant(): string {
  return process.env.MICROSOFT_TENANT_ID || "common";
}

export function getAppOrigin(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function getOutlookRedirectUri(): string {
  return `${getAppOrigin()}/api/outlook/callback`;
}

export function getAuthorizeUrl(state: string): string {
  const tenant = getMicrosoftTenant();
  const params = new URLSearchParams({
    client_id: requireEnv("MICROSOFT_CLIENT_ID"),
    response_type: "code",
    redirect_uri: getOutlookRedirectUri(),
    response_mode: "query",
    scope: OUTLOOK_SCOPES,
    state,
    prompt: "select_account",
  });
  return `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?${params}`;
}

export function signOAuthState(clerkId: string): string {
  const secret = requireEnv("MICROSOFT_TOKEN_ENCRYPTION_KEY");
  const nonce = crypto.randomUUID();
  const exp = Date.now() + 10 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ clerkId, nonce, exp }), "utf8").toString(
    "base64url"
  );
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyOAuthState(state: string): { clerkId: string } {
  const secret = requireEnv("MICROSOFT_TOKEN_ENCRYPTION_KEY");
  const [payload, sig] = state.split(".");
  if (!payload || !sig) throw new Error("Invalid OAuth state");
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new Error("Invalid OAuth state signature");
  }
  const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
    clerkId: string;
    exp: number;
  };
  if (!data.clerkId || typeof data.exp !== "number" || Date.now() > data.exp) {
    throw new Error("OAuth state expired");
  }
  return { clerkId: data.clerkId };
}

export type MicrosoftTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
  scope?: string;
};

export async function exchangeCodeForTokens(code: string): Promise<MicrosoftTokenResponse> {
  const tenant = getMicrosoftTenant();
  const body = new URLSearchParams({
    client_id: requireEnv("MICROSOFT_CLIENT_ID"),
    client_secret: requireEnv("MICROSOFT_CLIENT_SECRET"),
    grant_type: "authorization_code",
    code,
    redirect_uri: getOutlookRedirectUri(),
    scope: OUTLOOK_SCOPES,
  });

  const res = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Token exchange failed: ${res.status} ${text}`);
  }

  return (await res.json()) as MicrosoftTokenResponse;
}

export async function fetchMicrosoftProfile(
  accessToken: string
): Promise<{ mail?: string; userPrincipalName?: string }> {
  const res = await fetch("https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to load Microsoft profile: ${res.status} ${text}`);
  }
  return (await res.json()) as { mail?: string; userPrincipalName?: string };
}
