import { clerkMiddleware } from "@clerk/nextjs/server";

/**
 * נדרש לכל נתיב שקורא ל-auth() בצד השרת – בלעדיו auth() זורק שגיאה (500).
 *
 * ה-matcher מצומצם בכוונה: הרצת Clerk על כל הבקשות תקעה בעבר את השרת,
 * ושאר הדפים מאמתים בצד הלקוח ומול Convex.
 * כשמוסיפים auth() בנתיב חדש – חובה להוסיף אותו גם כאן.
 */
export default clerkMiddleware();

export const config = {
  matcher: ["/projects/:id+", "/api/outlook/:path*"],
};
