import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { ActionCtx } from "./_generated/server";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { decryptSecret, encryptSecret } from "./lib/outlookCrypto";

const GRAPH = "https://graph.microsoft.com/v1.0";

function requireMsEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set in Convex environment`);
  return value;
}

function getTenant(): string {
  return process.env.MICROSOFT_TENANT_ID || "common";
}

type GraphEvent = {
  id: string;
  subject?: string;
  bodyPreview?: string;
  location?: { displayName?: string };
  start?: { dateTime?: string; timeZone?: string };
  end?: { dateTime?: string; timeZone?: string };
  isAllDay?: boolean;
  webLink?: string;
};

function mapEvent(e: GraphEvent) {
  return {
    id: e.id,
    subject: e.subject ?? "(ללא כותרת)",
    bodyPreview: e.bodyPreview ?? "",
    location: e.location?.displayName ?? "",
    start: e.start?.dateTime ?? "",
    end: e.end?.dateTime ?? "",
    timeZone: e.start?.timeZone ?? e.end?.timeZone ?? "UTC",
    isAllDay: e.isAllDay ?? false,
    webLink: e.webLink ?? "",
  };
}

export const getConnectionStatus = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { connected: false as const };

    const row = await ctx.db
      .query("outlookConnections")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (!row) return { connected: false as const };

    return {
      connected: true as const,
      msAccountEmail: row.msAccountEmail,
      updatedAt: row.updatedAt,
    };
  },
});

export const disconnect = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const row = await ctx.db
      .query("outlookConnections")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (row) await ctx.db.delete(row._id);
  },
});

/** נשמר מה-OAuth callback ב-Next עם JWT של Clerk */
export const saveConnection = mutation({
  args: {
    msAccountEmail: v.string(),
    encryptedRefreshToken: v.string(),
    encryptedAccessToken: v.optional(v.string()),
    accessTokenExpiresAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const existing = await ctx.db
      .query("outlookConnections")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    const now = Date.now();
    const data = {
      clerkId: identity.subject,
      msAccountEmail: args.msAccountEmail,
      encryptedRefreshToken: args.encryptedRefreshToken,
      encryptedAccessToken: args.encryptedAccessToken,
      accessTokenExpiresAt: args.accessTokenExpiresAt,
      updatedAt: now,
    };

    if (existing) {
      await ctx.db.patch(existing._id, data);
      return existing._id;
    }
    return await ctx.db.insert("outlookConnections", data);
  },
});

export const getConnectionInternal = internalQuery({
  args: { clerkId: v.string() },
  handler: async (ctx, { clerkId }) => {
    return await ctx.db
      .query("outlookConnections")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", clerkId))
      .unique();
  },
});

export const patchTokensInternal = internalMutation({
  args: {
    clerkId: v.string(),
    encryptedRefreshToken: v.optional(v.string()),
    encryptedAccessToken: v.string(),
    accessTokenExpiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("outlookConnections")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!row) throw new Error("Outlook connection not found");

    await ctx.db.patch(row._id, {
      encryptedAccessToken: args.encryptedAccessToken,
      accessTokenExpiresAt: args.accessTokenExpiresAt,
      ...(args.encryptedRefreshToken ? { encryptedRefreshToken: args.encryptedRefreshToken } : {}),
      updatedAt: Date.now(),
    });
  },
});

async function refreshAccessToken(refreshToken: string): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}> {
  const body = new URLSearchParams({
    client_id: requireMsEnv("MICROSOFT_CLIENT_ID"),
    client_secret: requireMsEnv("MICROSOFT_CLIENT_SECRET"),
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    scope: [
      "openid",
      "profile",
      "email",
      "offline_access",
      "User.Read",
      "Calendars.ReadWrite",
    ].join(" "),
  });

  const res = await fetch(`https://login.microsoftonline.com/${getTenant()}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to refresh Microsoft token: ${res.status} ${text}`);
  }

  return (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };
}

async function getAccessTokenForUser(ctx: ActionCtx, clerkId: string): Promise<string> {
  const row = await ctx.runQuery(internal.outlook.getConnectionInternal, { clerkId });
  if (!row) throw new Error("Outlook אינו מחובר");

  const skewMs = 60_000;
  if (
    row.encryptedAccessToken &&
    row.accessTokenExpiresAt &&
    row.accessTokenExpiresAt > Date.now() + skewMs
  ) {
    return await decryptSecret(row.encryptedAccessToken);
  }

  const refreshToken = await decryptSecret(row.encryptedRefreshToken);
  const tokens = await refreshAccessToken(refreshToken);
  const encryptedAccessToken = await encryptSecret(tokens.access_token);
  const encryptedRefreshToken = tokens.refresh_token
    ? await encryptSecret(tokens.refresh_token)
    : undefined;

  await ctx.runMutation(internal.outlook.patchTokensInternal, {
    clerkId,
    encryptedAccessToken,
    encryptedRefreshToken,
    accessTokenExpiresAt: Date.now() + tokens.expires_in * 1000,
  });

  return tokens.access_token;
}

async function graphFetch(accessToken: string, path: string, init?: RequestInit) {
  const res = await fetch(`${GRAPH}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  return res;
}

export const listEvents = action({
  args: {
    daysAhead: v.optional(v.number()),
  },
  handler: async (ctx, { daysAhead }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const accessToken = await getAccessTokenForUser(ctx, identity.subject);
    const start = new Date();
    const end = new Date();
    end.setDate(end.getDate() + (daysAhead ?? 14));

    const params = new URLSearchParams({
      startDateTime: start.toISOString(),
      endDateTime: end.toISOString(),
      $orderby: "start/dateTime",
      $top: "50",
      $select: "id,subject,bodyPreview,location,start,end,isAllDay,webLink",
    });

    const res = await graphFetch(accessToken, `/me/calendarView?${params}`);
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Graph listEvents failed: ${res.status} ${text}`);
    }

    const data = (await res.json()) as { value?: GraphEvent[] };
    return (data.value ?? []).map(mapEvent);
  },
});

export const createEvent = action({
  args: {
    subject: v.string(),
    start: v.string(),
    end: v.string(),
    location: v.optional(v.string()),
    body: v.optional(v.string()),
    timeZone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const subject = args.subject.trim();
    if (!subject) throw new Error("כותרת האירוע נדרשת");

    const accessToken = await getAccessTokenForUser(ctx, identity.subject);
    const timeZone = args.timeZone || "Asia/Jerusalem";

    const payload = {
      subject,
      body: {
        contentType: "Text",
        content: args.body?.trim() ?? "",
      },
      start: { dateTime: args.start, timeZone },
      end: { dateTime: args.end, timeZone },
      location: args.location?.trim() ? { displayName: args.location.trim() } : undefined,
    };

    const res = await graphFetch(accessToken, "/me/events", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`יצירת אירוע נכשלה: ${res.status} ${text}`);
    }

    const created = (await res.json()) as GraphEvent;
    return mapEvent(created);
  },
});

export const updateEvent = action({
  args: {
    eventId: v.string(),
    subject: v.string(),
    start: v.string(),
    end: v.string(),
    location: v.optional(v.string()),
    body: v.optional(v.string()),
    timeZone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const subject = args.subject.trim();
    if (!subject) throw new Error("כותרת האירוע נדרשת");

    const accessToken = await getAccessTokenForUser(ctx, identity.subject);
    const timeZone = args.timeZone || "Asia/Jerusalem";

    const payload = {
      subject,
      body: {
        contentType: "Text",
        content: args.body?.trim() ?? "",
      },
      start: { dateTime: args.start, timeZone },
      end: { dateTime: args.end, timeZone },
      location: { displayName: args.location?.trim() ?? "" },
    };

    const res = await graphFetch(accessToken, `/me/events/${encodeURIComponent(args.eventId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`עדכון אירוע נכשל: ${res.status} ${text}`);
    }

    const updated = (await res.json()) as GraphEvent;
    return mapEvent(updated);
  },
});

export const deleteEvent = action({
  args: { eventId: v.string() },
  handler: async (ctx, { eventId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const accessToken = await getAccessTokenForUser(ctx, identity.subject);
    const res = await graphFetch(accessToken, `/me/events/${encodeURIComponent(eventId)}`, {
      method: "DELETE",
    });

    if (!res.ok && res.status !== 204) {
      const text = await res.text();
      throw new Error(`מחיקת אירוע נכשלה: ${res.status} ${text}`);
    }

    return { ok: true as const };
  },
});
