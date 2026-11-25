import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listForUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await ctx.db
      .query("generalContactDepartments")
      .withIndex("by_clerk_created", (q) => q.eq("clerkId", identity.subject))
      .order("desc")
      .collect();
  },
});

export const add = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const trimmed = name.trim();
    if (!trimmed) throw new Error("שם המחלקה הוא שדה חובה");

    return await ctx.db.insert("generalContactDepartments", {
      name: trimmed,
      clerkId: identity.subject,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("generalContactDepartments"),
    name: v.string(),
  },
  handler: async (ctx, { id, name }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const department = await ctx.db.get(id);
    if (!department || department.clerkId !== identity.subject) {
      throw new Error("Department not found or access denied");
    }

    const trimmed = name.trim();
    if (!trimmed) throw new Error("שם המחלקה הוא שדה חובה");

    await ctx.db.patch(id, { name: trimmed });
  },
});

export const remove = mutation({
  args: { id: v.id("generalContactDepartments") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const department = await ctx.db.get(id);
    if (!department || department.clerkId !== identity.subject) {
      throw new Error("Department not found or access denied");
    }

    const contacts = await ctx.db
      .query("generalContacts")
      .withIndex("by_department_id", (q) => q.eq("departmentId", id))
      .collect();

    for (const contact of contacts) {
      await ctx.db.delete(contact._id);
    }

    await ctx.db.delete(id);
  },
});
