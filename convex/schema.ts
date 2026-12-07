import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  projects: defineTable({
    name: v.string(),
    coordinationNumber: v.optional(v.string()),
    planNumber: v.optional(v.string()),
    quoteNumber: v.optional(v.string()),
    description: v.optional(v.string()),
    clerkId: v.string(),
    createdAt: v.number(),
  }).index("by_clerk_id", ["clerkId"]),

  projectLinks: defineTable({
    projectId: v.id("projects"),
    name: v.string(),
    url: v.string(),
    clerkId: v.string(),
    createdAt: v.number(),
  }).index("by_project_id", ["projectId"]),

  projectContacts: defineTable({
    projectId: v.id("projects"),
    name: v.string(),
    phone: v.string(),
    email: v.string(),
    clerkId: v.string(),
    createdAt: v.number(),
  }).index("by_project_id", ["projectId"]),

  projectArrangements: defineTable({
    projectId: v.id("projects"),
    type: v.string(),
    // כותרת הכפתור כפי שמוצגת בממשק (למשל "הריסה א'")
    label: v.optional(v.string()),
    notes: v.optional(v.string()),
    clerkId: v.string(),
    createdAt: v.number(),
  }).index("by_project_id", ["projectId"]),

  arrangementChecklistAnswers: defineTable({
    arrangementId: v.id("projectArrangements"),
    questionKey: v.string(),
    answer: v.string(),
    clerkId: v.string(),
    updatedAt: v.number(),
  })
    .index("by_arrangement_id", ["arrangementId"])
    .index("by_arrangement_and_question", ["arrangementId", "questionKey"]),

  projectJournalEntries: defineTable({
    projectId: v.id("projects"),
    text: v.string(),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_project_id", ["projectId"])
    .index("by_project_created", ["projectId", "createdAt"]),

  projectStatusEntries: defineTable({
    projectId: v.id("projects"),
    status: v.string(),
    text: v.string(),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_project_id", ["projectId"])
    .index("by_project_created", ["projectId", "createdAt"]),

  projectOpenProjects: defineTable({
    projectId: v.id("projects"),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_clerk_project", ["clerkId", "projectId"]),

  notebookTasks: defineTable({
    name: v.string(),
    description: v.string(),
    status: v.optional(v.string()),
    /** רקע #FCBAAC – נדרש ארגון אתר (מתבטל רק בעריכת הפרויקט) */
    needsSiteOrganization: v.optional(v.boolean()),
    /** רקע צהוב בהיר – א״א בשרטוט (תוכנית נשלחה, ממתינים לקבלה) */
    siteOrganizationInDrawing: v.optional(v.boolean()),
    /**
     * אחרי יציאה מסטטוס «סבב חתימות-אגף תנועה» אם לא נשלח עדכון לארגון אתר –
     * הרקע האדום מהבהב עד שמסמנים שנשלח (א״א בשרטוט)
     */
    siteOrganizationUpdatePending: v.optional(v.boolean()),
    /**
     * אחרי מעבר ל«פרוטוקול חתום» אם בחרו «הזכר לי» –
     * סמל הורדה מהבהב על הפרויקט עד שמבטלים / מסמנים שהורד
     */
    signedPlansDownloadReminder: v.optional(v.boolean()),
    /** שדה ישן לתאימות לאחור – לא בשימוש יותר */
    siteOrganizationEntryId: v.optional(v.id("notebookTaskEntries")),
    projectId: v.optional(v.id("projects")),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_clerk_created", ["clerkId", "createdAt"]),

  /** משימות/פעולות נוספות בתוך חלונית התיאור של משימת מחברת */
  notebookTaskEntries: defineTable({
    notebookTaskId: v.id("notebookTasks"),
    text: v.string(),
    completed: v.optional(v.boolean()),
    /** אינדקסים של תתי־משימות (מופרדות ב־..) שסומנו כבוצעו */
    completedSubtasks: v.optional(v.array(v.number())),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_task_id", ["notebookTaskId"])
    .index("by_task_created", ["notebookTaskId", "createdAt"]),

  /** קישורים בחלונית התיאור של משימת מחברת */
  notebookTaskLinks: defineTable({
    notebookTaskId: v.id("notebookTasks"),
    url: v.string(),
    category: v.union(v.literal("עירייה"), v.literal("GIS"), v.literal("גוגל מפות")),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_task_id", ["notebookTaskId"])
    .index("by_task_created", ["notebookTaskId", "createdAt"]),

  /** אנשי קשר בחלונית התיאור של משימת מחברת */
  notebookTaskContacts: defineTable({
    notebookTaskId: v.id("notebookTasks"),
    name: v.string(),
    phone: v.string(),
    email: v.string(),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_task_id", ["notebookTaskId"])
    .index("by_task_created", ["notebookTaskId", "createdAt"]),

  /** מחלקות לאנשי קשר כלליים (שם חופשי שהמשתמש בוחר) */
  generalContactDepartments: defineTable({
    name: v.string(),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_clerk_created", ["clerkId", "createdAt"]),

  /** אנשי קשר כלליים בתוך מחלקה — לא קשורים לפרויקט ספציפי */
  generalContacts: defineTable({
    departmentId: v.id("generalContactDepartments"),
    name: v.string(),
    phone: v.string(),
    email: v.string(),
    notes: v.optional(v.string()),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_department_id", ["departmentId"])
    .index("by_department_created", ["departmentId", "createdAt"]),

  /** פרטי מהנדסים */
  engineers: defineTable({
    name: v.string(),
    email: v.string(),
    idNumber: v.string(),
    phone: v.string(),
    licenseNumber: v.string(),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_clerk_created", ["clerkId", "createdAt"]),

  /** פתקים ליד חלונית המחברת */
  stickyNotes: defineTable({
    text: v.string(),
    completed: v.optional(v.boolean()),
    /** אינדקסים של תתי־משימות (מופרדות ב־..) שסומנו כבוצעו */
    completedSubtasks: v.optional(v.array(v.number())),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_clerk_created", ["clerkId", "createdAt"]),

  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    fullName: v.optional(v.string()),
    role: v.union(v.literal("admin"), v.literal("user")),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_email", ["email"])
    .index("by_role", ["role"]),

  /** חיבור יומן Outlook חיצוני (Microsoft Graph) – נפרד מחשבון Clerk */
  outlookConnections: defineTable({
    clerkId: v.string(),
    msAccountEmail: v.string(),
    encryptedRefreshToken: v.string(),
    encryptedAccessToken: v.optional(v.string()),
    accessTokenExpiresAt: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_clerk_id", ["clerkId"]),

  /** עבודות שונות – כותרת + מלל */
  miscWorks: defineTable({
    title: v.string(),
    body: v.string(),
    clerkId: v.string(),
    createdAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_clerk_created", ["clerkId", "createdAt"]),
});
