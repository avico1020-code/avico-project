import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const NOTEBOOK_STATUS_OPTIONS = [
  "בשרטוט",
  "ממתין לאישור לקוח",
  "ממתין לוועדה",
  "סבב חתימות-אגף תנועה",
  "סבב חתימות-משטרה",
  "סבב חתימות-אופיר כהן",
  "פרוטוקול חתום",
  "לשבת עם שירן",
  "ממתין לארגון אתר",
] as const;

export const listForUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await ctx.db
      .query("notebookTasks")
      .withIndex("by_clerk_created", (q) => q.eq("clerkId", identity.subject))
      .order("desc")
      .collect();
  },
});

export const add = mutation({
  args: {
    name: v.string(),
    description: v.string(),
  },
  handler: async (ctx, { name, description }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const trimmedName = name.trim();
    if (!trimmedName) throw new Error("שם המשימה לא יכול להיות ריק");

    const trimmedDescription = description.trim();
    if (!trimmedDescription) throw new Error("תיאור המשימה לא יכול להיות ריק");

    const lower = trimmedName.toLowerCase();
    const projects = await ctx.db
      .query("projects")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .collect();
    const matched =
      projects.find((p) => p.name.trim().toLowerCase() === lower) ??
      projects.find((p) => p.coordinationNumber?.trim().toLowerCase() === lower) ??
      projects.find((p) => {
        const pn = p.name.trim().toLowerCase();
        return pn.includes(lower) || lower.includes(pn);
      });

    return await ctx.db.insert("notebookTasks", {
      name: trimmedName,
      description: trimmedDescription,
      projectId: matched?._id,
      clerkId: identity.subject,
      createdAt: Date.now(),
    });
  },
});

export const setProjectId = mutation({
  args: {
    id: v.id("notebookTasks"),
    projectId: v.id("projects"),
  },
  handler: async (ctx, { id, projectId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(id);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    const project = await ctx.db.get(projectId);
    if (!project || project.clerkId !== identity.subject) {
      throw new Error("Project not found or access denied");
    }

    await ctx.db.patch(id, { projectId });
  },
});

export const updateDescription = mutation({
  args: {
    id: v.id("notebookTasks"),
    description: v.string(),
  },
  handler: async (ctx, { id, description }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(id);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    const trimmedDescription = description.trim();
    if (!trimmedDescription) throw new Error("תיאור המשימה לא יכול להיות ריק");

    await ctx.db.patch(id, { description: trimmedDescription });
  },
});

export const updateStatus = mutation({
  args: {
    id: v.id("notebookTasks"),
    status: v.string(),
  },
  handler: async (ctx, { id, status }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(id);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    if (!NOTEBOOK_STATUS_OPTIONS.includes(status as (typeof NOTEBOOK_STATUS_OPTIONS)[number])) {
      throw new Error("Invalid status value");
    }

    await ctx.db.patch(id, { status });
  },
});

export const setNeedsSiteOrganization = mutation({
  args: {
    id: v.id("notebookTasks"),
    needsSiteOrganization: v.boolean(),
  },
  handler: async (ctx, { id, needsSiteOrganization }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(id);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    await ctx.db.patch(id, {
      needsSiteOrganization,
      // א״א נדרש וא״א בשרטוט הדדיים
      ...(needsSiteOrganization
        ? { siteOrganizationInDrawing: false }
        : { siteOrganizationUpdatePending: false }),
    });
  },
});

/** עדכון מצב ארגון אתר למספר פרויקטים: required | inDrawing | none */
export const setSiteOrganizationBulk = mutation({
  args: {
    ids: v.array(v.id("notebookTasks")),
    state: v.union(v.literal("required"), v.literal("inDrawing"), v.literal("none")),
  },
  handler: async (ctx, { ids, state }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const patch =
      state === "required"
        ? {
            needsSiteOrganization: true,
            siteOrganizationInDrawing: false,
          }
        : state === "inDrawing"
          ? {
              needsSiteOrganization: false,
              siteOrganizationInDrawing: true,
              siteOrganizationUpdatePending: false,
            }
          : {
              needsSiteOrganization: false,
              siteOrganizationInDrawing: false,
              siteOrganizationUpdatePending: false,
            };

    for (const id of ids) {
      const task = await ctx.db.get(id);
      if (!task || task.clerkId !== identity.subject) {
        throw new Error("Task not found or access denied");
      }
      await ctx.db.patch(id, patch);
    }
  },
});

/**
 * תשובה להודעה «שלח עדכון לארגון אתר» אחרי יציאה מסבב אגף תנועה.
 * sent → צהוב (א״א בשרטוט)
 * notSent → אדום מהבהב עד שיסומן שנשלח
 */
export const respondSiteOrganizationUpdate = mutation({
  args: {
    id: v.id("notebookTasks"),
    answer: v.union(v.literal("sent"), v.literal("notSent")),
  },
  handler: async (ctx, { id, answer }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(id);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    if (answer === "sent") {
      await ctx.db.patch(id, {
        needsSiteOrganization: false,
        siteOrganizationInDrawing: true,
        siteOrganizationUpdatePending: false,
      });
      return;
    }

    await ctx.db.patch(id, {
      needsSiteOrganization: true,
      siteOrganizationInDrawing: false,
      siteOrganizationUpdatePending: true,
    });
  },
});

/**
 * תשובה להודעה «הורד תוכניות חתומות» אחרי מעבר לפרוטוקול חתום.
 * downloaded → אין תזכורת
 * remind → סמל הורדה מהבהב על הפרויקט
 */
export const respondSignedPlansDownload = mutation({
  args: {
    id: v.id("notebookTasks"),
    answer: v.union(v.literal("downloaded"), v.literal("remind")),
  },
  handler: async (ctx, { id, answer }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(id);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    await ctx.db.patch(id, {
      signedPlansDownloadReminder: answer === "remind",
    });
  },
});

/** ביטול תזכורת הורדת תוכניות חתומות (לחיצה על הסמל) */
export const clearSignedPlansDownloadReminder = mutation({
  args: { id: v.id("notebookTasks") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(id);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    await ctx.db.patch(id, { signedPlansDownloadReminder: false });
  },
});

export const update = mutation({
  args: {
    id: v.id("notebookTasks"),
    name: v.string(),
    description: v.string(),
  },
  handler: async (ctx, { id, name, description }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(id);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    const trimmedName = name.trim();
    if (!trimmedName) throw new Error("שם המשימה לא יכול להיות ריק");

    const trimmedDescription = description.trim();
    if (!trimmedDescription) throw new Error("תיאור המשימה לא יכול להיות ריק");

    await ctx.db.patch(id, {
      name: trimmedName,
      description: trimmedDescription,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("notebookTasks") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(id);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    const relatedTables = [
      "notebookTaskEntries",
      "notebookTaskLinks",
      "notebookTaskContacts",
    ] as const;

    for (const table of relatedTables) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_task_id", (q) => q.eq("notebookTaskId", id))
        .collect();
      for (const row of rows) {
        await ctx.db.delete(row._id);
      }
    }

    await ctx.db.delete(id);
  },
});
