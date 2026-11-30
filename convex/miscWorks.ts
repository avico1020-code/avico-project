import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listForUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await ctx.db
      .query("miscWorks")
      .withIndex("by_clerk_created", (q) => q.eq("clerkId", identity.subject))
      .order("desc")
      .collect();
  },
});

export const add = mutation({
  args: {
    title: v.string(),
    body: v.string(),
  },
  handler: async (ctx, { title, body }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const trimmedTitle = title.trim();
    if (!trimmedTitle) throw new Error("כותרת העבודה לא יכולה להיות ריקה");

    const trimmedBody = body.trim();
    if (!trimmedBody) throw new Error("מלל העבודה לא יכול להיות ריק");

    return await ctx.db.insert("miscWorks", {
      title: trimmedTitle,
      body: trimmedBody,
      clerkId: identity.subject,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("miscWorks"),
    title: v.string(),
    body: v.string(),
  },
  handler: async (ctx, { id, title, body }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const work = await ctx.db.get(id);
    if (!work || work.clerkId !== identity.subject) {
      throw new Error("Work not found or access denied");
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) throw new Error("כותרת העבודה לא יכולה להיות ריקה");

    const trimmedBody = body.trim();
    if (!trimmedBody) throw new Error("מלל העבודה לא יכול להיות ריק");

    await ctx.db.patch(id, {
      title: trimmedTitle,
      body: trimmedBody,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("miscWorks") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const work = await ctx.db.get(id);
    if (!work || work.clerkId !== identity.subject) {
      throw new Error("Work not found or access denied");
    }

    await ctx.db.delete(id);
  },
});
