import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listForUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await ctx.db
      .query("engineers")
      .withIndex("by_clerk_created", (q) => q.eq("clerkId", identity.subject))
      .order("desc")
      .collect();
  },
});

export const add = mutation({
  args: {
    name: v.string(),
    email: v.string(),
    idNumber: v.string(),
    phone: v.string(),
    licenseNumber: v.string(),
  },
  handler: async (ctx, { name, email, idNumber, phone, licenseNumber }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const trimmedName = name.trim();
    if (!trimmedName) throw new Error("שם מהנדס הוא שדה חובה");

    return await ctx.db.insert("engineers", {
      name: trimmedName,
      email: email.trim(),
      idNumber: idNumber.trim(),
      phone: phone.trim(),
      licenseNumber: licenseNumber.trim(),
      clerkId: identity.subject,
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { id: v.id("engineers") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const engineer = await ctx.db.get(id);
    if (!engineer || engineer.clerkId !== identity.subject) {
      throw new Error("Engineer not found or access denied");
    }

    await ctx.db.delete(id);
  },
});
