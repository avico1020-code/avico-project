import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listForUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await ctx.db
      .query("stickyNotes")
      .withIndex("by_clerk_created", (q) => q.eq("clerkId", identity.subject))
      .order("desc")
      .collect();
  },
});

export const add = mutation({
  args: { text: v.string() },
  handler: async (ctx, { text }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const trimmed = text.trim();
    if (!trimmed) throw new Error("תוכן הפתק לא יכול להיות ריק");

    return await ctx.db.insert("stickyNotes", {
      text: trimmed,
      completed: false,
      clerkId: identity.subject,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("stickyNotes"),
    text: v.string(),
  },
  handler: async (ctx, { id, text }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const note = await ctx.db.get(id);
    if (!note || note.clerkId !== identity.subject) {
      throw new Error("Note not found or access denied");
    }

    const trimmed = text.trim();
    if (!trimmed) throw new Error("תוכן הפתק לא יכול להיות ריק");

    await ctx.db.patch(id, { text: trimmed });
  },
});

export const setCompleted = mutation({
  args: {
    id: v.id("stickyNotes"),
    completed: v.boolean(),
  },
  handler: async (ctx, { id, completed }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const note = await ctx.db.get(id);
    if (!note || note.clerkId !== identity.subject) {
      throw new Error("Note not found or access denied");
    }

    await ctx.db.patch(id, { completed });
  },
});

export const remove = mutation({
  args: { id: v.id("stickyNotes") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const note = await ctx.db.get(id);
    if (!note || note.clerkId !== identity.subject) {
      throw new Error("Note not found or access denied");
    }

    await ctx.db.delete(id);
  },
});
