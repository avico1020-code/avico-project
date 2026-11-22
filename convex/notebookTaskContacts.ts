import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listByTask = query({
  args: { notebookTaskId: v.id("notebookTasks") },
  handler: async (ctx, { notebookTaskId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const task = await ctx.db.get(notebookTaskId);
    if (!task || task.clerkId !== identity.subject) return [];

    return await ctx.db
      .query("notebookTaskContacts")
      .withIndex("by_task_created", (q) => q.eq("notebookTaskId", notebookTaskId))
      .order("asc")
      .collect();
  },
});

export const add = mutation({
  args: {
    notebookTaskId: v.id("notebookTasks"),
    name: v.string(),
    phone: v.string(),
    email: v.string(),
  },
  handler: async (ctx, { notebookTaskId, name, phone, email }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(notebookTaskId);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    const trimmedName = name.trim();
    if (!trimmedName) throw new Error("שם איש קשר הוא שדה חובה");

    return await ctx.db.insert("notebookTaskContacts", {
      notebookTaskId,
      name: trimmedName,
      phone: phone.trim(),
      email: email.trim(),
      clerkId: identity.subject,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("notebookTaskContacts"),
    name: v.string(),
    phone: v.string(),
    email: v.string(),
  },
  handler: async (ctx, { id, name, phone, email }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const contact = await ctx.db.get(id);
    if (!contact || contact.clerkId !== identity.subject) {
      throw new Error("Contact not found or access denied");
    }

    const trimmedName = name.trim();
    if (!trimmedName) throw new Error("שם איש קשר הוא שדה חובה");

    await ctx.db.patch(id, {
      name: trimmedName,
      phone: phone.trim(),
      email: email.trim(),
    });
  },
});

export const remove = mutation({
  args: { id: v.id("notebookTaskContacts") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const contact = await ctx.db.get(id);
    if (!contact || contact.clerkId !== identity.subject) {
      throw new Error("Contact not found or access denied");
    }

    await ctx.db.delete(id);
  },
});
