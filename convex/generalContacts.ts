import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listByDepartment = query({
  args: { departmentId: v.id("generalContactDepartments") },
  handler: async (ctx, { departmentId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const department = await ctx.db.get(departmentId);
    if (!department || department.clerkId !== identity.subject) return [];

    return await ctx.db
      .query("generalContacts")
      .withIndex("by_department_created", (q) => q.eq("departmentId", departmentId))
      .order("desc")
      .collect();
  },
});

export const listForUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await ctx.db
      .query("generalContacts")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .collect();
  },
});

export const add = mutation({
  args: {
    departmentId: v.id("generalContactDepartments"),
    name: v.string(),
    phone: v.string(),
    email: v.string(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { departmentId, name, phone, email, notes }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const department = await ctx.db.get(departmentId);
    if (!department || department.clerkId !== identity.subject) {
      throw new Error("Department not found or access denied");
    }

    const trimmedName = name.trim();
    if (!trimmedName) throw new Error("שם איש קשר הוא שדה חובה");

    return await ctx.db.insert("generalContacts", {
      departmentId,
      name: trimmedName,
      phone: phone.trim(),
      email: email.trim(),
      notes: notes?.trim() || undefined,
      clerkId: identity.subject,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("generalContacts"),
    name: v.string(),
    phone: v.string(),
    email: v.string(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { id, name, phone, email, notes }) => {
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
      notes: notes?.trim() || undefined,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("generalContacts") },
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
