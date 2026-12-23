import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const create = mutation({
  args: {
    name: v.string(),
    coordinationNumber: v.optional(v.string()),
    planNumber: v.optional(v.string()),
    quoteNumber: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }
    if (!args.name.trim()) {
      throw new Error("שם הפרויקט חובה");
    }
    return await ctx.db.insert("projects", {
      name: args.name.trim(),
      coordinationNumber: args.coordinationNumber?.trim() || undefined,
      planNumber: args.planNumber?.trim() || undefined,
      quoteNumber: args.quoteNumber?.trim() || undefined,
      clerkId: identity.subject,
      createdAt: Date.now(),
    });
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return [];
    }
    return await ctx.db
      .query("projects")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .order("desc")
      .collect();
  },
});

export const get = query({
  args: { id: v.id("projects") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }
    const project = await ctx.db.get(id);
    if (!project || project.clerkId !== identity.subject) {
      return null;
    }
    return project;
  },
});

export const updateFields = mutation({
  args: {
    id: v.id("projects"),
    coordinationNumber: v.optional(v.string()),
    planNumber: v.optional(v.string()),
    quoteNumber: v.optional(v.string()),
  },
  handler: async (ctx, { id, coordinationNumber, planNumber, quoteNumber }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }
    const project = await ctx.db.get(id);
    if (!project || project.clerkId !== identity.subject) {
      throw new Error("Project not found or access denied");
    }

    const patch: Record<string, string | undefined> = {};
    if (coordinationNumber !== undefined) {
      patch.coordinationNumber = coordinationNumber.trim() || undefined;
    }
    if (planNumber !== undefined) {
      patch.planNumber = planNumber.trim() || undefined;
    }
    if (quoteNumber !== undefined) {
      patch.quoteNumber = quoteNumber.trim() || undefined;
    }

    if (Object.keys(patch).length === 0) return;

    await ctx.db.patch(id, patch);
  },
});

export const updateDescription = mutation({
  args: { id: v.id("projects"), description: v.optional(v.string()) },
  handler: async (ctx, { id, description }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }
    const project = await ctx.db.get(id);
    if (!project || project.clerkId !== identity.subject) {
      throw new Error("Project not found or access denied");
    }
    await ctx.db.patch(id, {
      description: description === undefined ? undefined : description.trim() || undefined,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("projects") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }
    const project = await ctx.db.get(id);
    if (!project || project.clerkId !== identity.subject) {
      throw new Error("Project not found or access denied");
    }

    const arrangements = await ctx.db
      .query("projectArrangements")
      .withIndex("by_project_id", (q) => q.eq("projectId", id))
      .collect();
    for (const arrangement of arrangements) {
      const answers = await ctx.db
        .query("arrangementChecklistAnswers")
        .withIndex("by_arrangement_id", (q) => q.eq("arrangementId", arrangement._id))
        .collect();
      for (const answer of answers) {
        await ctx.db.delete(answer._id);
      }
      await ctx.db.delete(arrangement._id);
    }

    const relatedTables = [
      "projectLinks",
      "projectContacts",
      "projectJournalEntries",
      "projectStatusEntries",
    ] as const;
    for (const table of relatedTables) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_project_id", (q) => q.eq("projectId", id))
        .collect();
      for (const row of rows) {
        await ctx.db.delete(row._id);
      }
    }

    const openRows = await ctx.db
      .query("projectOpenProjects")
      .withIndex("by_clerk_project", (q) => q.eq("clerkId", identity.subject).eq("projectId", id))
      .collect();
    for (const row of openRows) {
      await ctx.db.delete(row._id);
    }

    // משימות המחברת נשארות – רק הקישור לפרויקט שנמחק מוסר
    const tasks = await ctx.db
      .query("notebookTasks")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .collect();
    for (const task of tasks) {
      if (task.projectId === id) {
        await ctx.db.patch(task._id, { projectId: undefined });
      }
    }

    await ctx.db.delete(id);
  },
});
