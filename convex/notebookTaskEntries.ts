import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/** מפצל טקסט משימה לתתי־משימות לפי .. */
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

export const listByTask = query({
  args: { notebookTaskId: v.id("notebookTasks") },
  handler: async (ctx, { notebookTaskId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const task = await ctx.db.get(notebookTaskId);
    if (!task || task.clerkId !== identity.subject) return [];

    // מהחדש לישן
    return await ctx.db
      .query("notebookTaskEntries")
      .withIndex("by_task_created", (q) => q.eq("notebookTaskId", notebookTaskId))
      .order("desc")
      .collect();
  },
});

export const add = mutation({
  args: {
    notebookTaskId: v.id("notebookTasks"),
    text: v.string(),
  },
  handler: async (ctx, { notebookTaskId, text }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const task = await ctx.db.get(notebookTaskId);
    if (!task || task.clerkId !== identity.subject) {
      throw new Error("Task not found or access denied");
    }

    const trimmed = text.trim();
    if (!trimmed) throw new Error("תוכן המשימה לא יכול להיות ריק");

    return await ctx.db.insert("notebookTaskEntries", {
      notebookTaskId,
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
    id: v.id("notebookTaskEntries"),
    text: v.string(),
  },
  handler: async (ctx, { id, text }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const entry = await ctx.db.get(id);
    if (!entry || entry.clerkId !== identity.subject) {
      throw new Error("Entry not found or access denied");
    }

    const trimmed = text.trim();
    if (!trimmed) throw new Error("תוכן המשימה לא יכול להיות ריק");

    const parts = splitSubtasks(trimmed);
    const completedSubtasks = normalizeCompletedSubtasks(entry.completedSubtasks, parts.length);

    await ctx.db.patch(id, {
      text: trimmed,
      completedSubtasks,
      completed: isFullyCompleted(parts.length, completedSubtasks),
    });
  },
});

export const setCompleted = mutation({
  args: {
    id: v.id("notebookTaskEntries"),
    completed: v.boolean(),
  },
  handler: async (ctx, { id, completed }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const entry = await ctx.db.get(id);
    if (!entry || entry.clerkId !== identity.subject) {
      throw new Error("Entry not found or access denied");
    }

    const parts = splitSubtasks(entry.text);
    const completedSubtasks = completed ? parts.map((_, index) => index) : [];

    await ctx.db.patch(id, { completed, completedSubtasks });
  },
});

export const setSubtaskCompleted = mutation({
  args: {
    id: v.id("notebookTaskEntries"),
    index: v.number(),
    completed: v.boolean(),
  },
  handler: async (ctx, { id, index, completed }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const entry = await ctx.db.get(id);
    if (!entry || entry.clerkId !== identity.subject) {
      throw new Error("Entry not found or access denied");
    }

    const parts = splitSubtasks(entry.text);
    if (index < 0 || index >= parts.length) {
      throw new Error("תת־משימה לא נמצאה");
    }

    const current = new Set(normalizeCompletedSubtasks(entry.completedSubtasks, parts.length));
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
  args: { id: v.id("notebookTaskEntries") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const entry = await ctx.db.get(id);
    if (!entry || entry.clerkId !== identity.subject) {
      throw new Error("Entry not found or access denied");
    }

    await ctx.db.delete(id);
  },
});

/** מזהי משימות מחברת שיש להן לפחות משימה אחת שטרם בוצעה */
export const taskIdsWithOpenEntries = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [] as string[];

    const tasks = await ctx.db
      .query("notebookTasks")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .collect();

    const openIds: string[] = [];
    for (const task of tasks) {
      const entries = await ctx.db
        .query("notebookTaskEntries")
        .withIndex("by_task_id", (q) => q.eq("notebookTaskId", task._id))
        .collect();
      const hasOpen = entries.some((entry) => entry.completed !== true);
      if (hasOpen) {
        openIds.push(task._id);
      }
    }
    return openIds;
  },
});

/**
 * פרויקטים עם משימות פתוחות בלבד — לחלונית סרגל המשימות.
 * כולל מזהה רשומה ואינדקס תת־משימה לסימון בוצע.
 */
export const listProjectsWithTasks = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return [] as {
        taskId: string;
        projectName: string;
        tasks: {
          entryId: string;
          subtaskIndex: number | null;
          text: string;
        }[];
      }[];
    }

    const projects = await ctx.db
      .query("notebookTasks")
      .withIndex("by_clerk_created", (q) => q.eq("clerkId", identity.subject))
      .order("desc")
      .collect();

    const result: {
      taskId: string;
      projectName: string;
      tasks: {
        entryId: string;
        subtaskIndex: number | null;
        text: string;
      }[];
    }[] = [];

    for (const project of projects) {
      const entries = await ctx.db
        .query("notebookTaskEntries")
        .withIndex("by_task_created", (q) => q.eq("notebookTaskId", project._id))
        .order("desc")
        .collect();

      const tasks: {
        entryId: string;
        subtaskIndex: number | null;
        text: string;
      }[] = [];

      for (const entry of entries) {
        if (entry.completed === true) continue;

        const parts = splitSubtasks(entry.text);
        if (parts.length <= 1) {
          const text = entry.text.trim();
          if (text) {
            tasks.push({
              entryId: entry._id,
              subtaskIndex: null,
              text,
            });
          }
          continue;
        }

        const completed = new Set(
          normalizeCompletedSubtasks(entry.completedSubtasks, parts.length)
        );
        for (let i = 0; i < parts.length; i++) {
          if (completed.has(i)) continue;
          const part = parts[i]?.trim();
          if (!part) continue;
          tasks.push({
            entryId: entry._id,
            subtaskIndex: i,
            text: part,
          });
        }
      }

      if (tasks.length === 0) continue;

      result.push({
        taskId: project._id,
        projectName: project.name,
        tasks,
      });
    }

    return result;
  },
});

/**
 * פריטים לסרט הרץ בדף הבית.
 * רק פרויקטים עם משימות פתוחות; ליד כל פרויקט — המשימות הפתוחות (לא התיאור).
 */
export const listOpenTasksForTicker = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return [] as { taskId: string; projectName: string; taskText: string }[];
    }

    const tasks = await ctx.db
      .query("notebookTasks")
      .withIndex("by_clerk_created", (q) => q.eq("clerkId", identity.subject))
      .order("desc")
      .collect();

    const items: { taskId: string; projectName: string; taskText: string }[] = [];

    for (const task of tasks) {
      const entries = await ctx.db
        .query("notebookTaskEntries")
        .withIndex("by_task_created", (q) => q.eq("notebookTaskId", task._id))
        .order("desc")
        .collect();

      const openTaskTexts: string[] = [];

      for (const entry of entries) {
        if (entry.completed === true) continue;

        const parts = splitSubtasks(entry.text);
        if (parts.length <= 1) {
          const text = entry.text.trim();
          if (text) openTaskTexts.push(text);
          continue;
        }

        const completed = new Set(
          normalizeCompletedSubtasks(entry.completedSubtasks, parts.length)
        );
        for (let i = 0; i < parts.length; i++) {
          if (completed.has(i)) continue;
          const part = parts[i]?.trim();
          if (part) openTaskTexts.push(part);
        }
      }

      if (openTaskTexts.length === 0) continue;

      items.push({
        taskId: task._id,
        projectName: task.name,
        taskText: openTaskTexts.join(" · "),
      });
    }

    return items;
  },
});
