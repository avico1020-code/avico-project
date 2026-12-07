import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const LINK_CATEGORIES = ["עירייה", "GIS", "גוגל מפות"] as const;

export const listByTask = query({
  args: { notebookTaskId: v.id("notebookTasks") },
  handler: async (ctx, { notebookTaskId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const task = await ctx.db.get(notebookTaskId);
    if (!task || task.clerkId !== identity.subject) return [];

    return await ctx.db
      .query("notebookTaskLinks")
      .withIndex("by_task_created", (q) => q.eq("notebookTaskId", notebookTaskId))
      .order("asc")
      .collect();
  },
});

/** קישורי עירייה לכל פרויקטי המשתמש – לכפתור סטטוס אישורים בביקורת */
export const listMunicipalityLinksForUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return [] as { taskId: string; projectName: string; url: string }[];
    }

    const tasks = await ctx.db
      .query("notebookTasks")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .collect();

    const results: { taskId: string; projectName: string; url: string }[] = [];

    for (const task of tasks) {
      const links = await ctx.db
        .query("notebookTaskLinks")
        .withIndex("by_task_id", (q) => q.eq("notebookTaskId", task._id))
        .collect();
      const municipality = links.find((link) => link.category === "עירייה" && link.url.trim());
      if (!municipality) continue;
      results.push({
        taskId: task._id,
        projectName: task.name,
        url: municipality.url.trim(),
      });
    }

    return results;
  },
});

export const add = mutation({
  args: {
    notebookTaskId: v.id("notebookTasks"),
    url: v.string(),
    category: v.union(v.literal("עירייה"), v.literal("GIS"), v.literal("גוגל מפות")),
  },
  handler: async (ctx, { notebookTaskId, url, category }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(notebookTaskId);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    const trimmedUrl = url.trim();
    if (!trimmedUrl) throw new Error("הקישור לא יכול להיות ריק");

    return await ctx.db.insert("notebookTaskLinks", {
      notebookTaskId,
      url: trimmedUrl,
      category,
      clerkId: identity.subject,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("notebookTaskLinks"),
    url: v.string(),
    category: v.union(v.literal("עירייה"), v.literal("GIS"), v.literal("גוגל מפות")),
  },
  handler: async (ctx, { id, url, category }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const link = await ctx.db.get(id);
    if (!link || link.clerkId !== identity.subject) {
      throw new Error("Link not found or access denied");
    }

    const trimmedUrl = url.trim();
    if (!trimmedUrl) throw new Error("הקישור לא יכול להיות ריק");

    await ctx.db.patch(id, {
      url: trimmedUrl,
      category,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("notebookTaskLinks") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const link = await ctx.db.get(id);
    if (!link || link.clerkId !== identity.subject) {
      throw new Error("Link not found or access denied");
    }

    await ctx.db.delete(id);
  },
});
