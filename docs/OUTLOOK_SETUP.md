# חיבור Outlook (Microsoft Graph)

האפליקציה מתחברת ליומן Outlook **בנפרד** מחשבון Clerk. הכניסה לאפליקציה נשארת במייל האישי; מייל העבודה משמש רק ליומן.

## 1. רישום אפליקציה ב-Azure

1. היכנסו ל-[Azure Portal](https://portal.azure.com) → **Microsoft Entra ID** → **App registrations** → **New registration**.
2. שם: למשל `Avico Outlook`.
3. Supported account types: **Accounts in any organizational directory and personal Microsoft accounts**  
   (או רק ארגון העבודה אם IT דורש).
4. Redirect URI (פלטפורמה **Web**):
   - פיתוח: `http://localhost:3000/api/outlook/callback`
   - פרודקשן: `https://YOUR_DOMAIN/api/outlook/callback`
5. **API permissions** → Add → Microsoft Graph → Delegated:
   - `Calendars.ReadWrite`
   - `offline_access`
   - `User.Read`
6. **Certificates & secrets** → New client secret → העתיקו את הערך.

## 2. משתני סביבה ב-Next (`.env.local`)

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
MICROSOFT_CLIENT_ID=your-azure-app-client-id
MICROSOFT_CLIENT_SECRET=your-azure-client-secret
MICROSOFT_TENANT_ID=common
MICROSOFT_TOKEN_ENCRYPTION_KEY=paste-a-long-random-hex-string
```

`MICROSOFT_TENANT_ID=common` מאפשר חשבונות ארגון + אישיים. לארגון ספציפי בלבד שימו את ה-Tenant ID של העבודה.

## 3. אותם משתנים ב-Convex

ה-actions רצים ב-Convex ולכן צריך גם שם:

```bash
bunx convex env set MICROSOFT_CLIENT_ID "..."
bunx convex env set MICROSOFT_CLIENT_SECRET "..."
bunx convex env set MICROSOFT_TENANT_ID "common"
bunx convex env set MICROSOFT_TOKEN_ENCRYPTION_KEY "..."
```

(בלי הערכים האלה בפאנל Convex — רשימת/עריכת אירועים תיכשל אחרי החיבור.)

## 4. בדיקה

1. `bunx convex dev` + `bun dev`
2. התחברו לאפליקציה עם Clerk
3. לחצו **אירועים** → **חבר Outlook**
4. אשרו הרשאות בחשבון העבודה של Microsoft
5. צפו / צרו / ערכו / מחקו אירועים מהפאנל

## פתרון בעיות

| תסמין | מה לבדוק |
|---|---|
| Redirect URI mismatch | ה-URI ב-Azure זהה ל-`NEXT_PUBLIC_APP_URL` + `/api/outlook/callback` |
| AADSTS65001 / admin consent | IT צריך לאשר את האפליקציה ב-tenant העבודה |
| Events fail after connect | משתני Microsoft הוגדרו גם ב-Convex env |
| 401 מ-Graph | נתקו וחברו מחדש (רענון refresh token) |
