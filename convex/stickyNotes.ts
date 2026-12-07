import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/** מפצל טקסט פתק לתתי־משימות לפי .. */
export function splitSubtasks(text: string): string[] {
  return text
    .split("..")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function normalizeCompletedSubtasks(indices: number[] | undefined, subtaskCount: number): number[] {
  if (!indices || subtaskCount === 0) return [];
  const unique = [...new Set(indices.filter((i) => i >= 0 && i < subtaskCount))];
  unique.sort((a, b) => a - b);
  return unique;
}

function isFullyCompleted(subtaskCount: number, completedIndices: number[]): boolean {
  if (subtaskCount === 0) return false;
  return completedIndices.length >= subtaskCount;
}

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
      completedSubtasks: [],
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

    const parts = splitSubtasks(trimmed);
    const completedSubtasks = normalizeCompletedSubtasks(note.completedSubtasks, parts.length);

    await ctx.db.patch(id, {
      text: trimmed,
      completedSubtasks,
      completed: isFullyCompleted(parts.length, completedSubtasks),
    });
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

    const parts = splitSubtasks(note.text);
    const completedSubtasks = completed ? parts.map((_, index) => index) : [];

    await ctx.db.patch(id, { completed, completedSubtasks });
  },
});

export const setSubtaskCompleted = mutation({
  args: {
    id: v.id("stickyNotes"),
    index: v.number(),
    completed: v.boolean(),
  },
  handler: async (ctx, { id, index, completed }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const note = await ctx.db.get(id);
    if (!note || note.clerkId !== identity.subject) {
      throw new Error("Note not found or access denied");
    }

    const parts = splitSubtasks(note.text);
    if (index < 0 || index >= parts.length) {
      throw new Error("תת־משימה לא נמצאה");
    }

    const current = new Set(normalizeCompletedSubtasks(note.completedSubtasks, parts.length));
    if (completed) {
      current.add(index);
    } else {
      current.delete(index);
    }

    const completedSubtasks = [...current].sort((a, b) => a - b);
    await ctx.db.patch(id, {
      completedSubtasks,
      completed: isFullyCompleted(parts.length, completedSubtasks),
    });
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
