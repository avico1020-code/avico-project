import { spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tunnelUrlFile = join(root, ".tunnel-url");
const localBinary = join(root, "tools", "cloudflared.exe");
const cloudflaredBin = existsSync(localBinary) ? localBinary : "cloudflared";
const APP_ORIGIN = "http://localhost:3000";

if (!existsSync(localBinary)) {
  console.warn("⚠️  לא נמצא tools/cloudflared.exe — מנסה cloudflared מה-PATH.\n");
}

async function waitForApp(maxAttempts = 40) {
  for (let i = 1; i <= maxAttempts; i++) {
    try {
      const res = await fetch(APP_ORIGIN, { method: "GET", redirect: "manual" });
      if (res.status >= 200 && res.status < 500) {
        console.log(`✅ האפליקציה זמינה ב־${APP_ORIGIN}\n`);
        return true;
      }
    } catch {
      // עדיין לא למעלה
    }
    if (i === 1) {
      console.log("⏳ מחכה ש־bun dev יעלה על פורט 3000...");
      console.log("   טרמינל 1: bunx convex dev");
      console.log("   טרמינל 2: bun dev\n");
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

const appReady = await waitForApp();
if (!appReady) {
  console.error("❌ האפליקציה לא עלתה על http://localhost:3000");
  console.error("   הריצו קודם bunx convex dev ו־bun dev, ואז שוב: bun phone\n");
  process.exit(1);
}

console.log("🚀 מפעיל מנהרה לטלפון...\n");

const child = spawn(cloudflaredBin, ["tunnel", "--url", APP_ORIGIN], {
  cwd: root,
  windowsHide: true,
});

let saved = false;

function maybeCaptureUrl(chunk) {
  const text = chunk.toString();
  process.stdout.write(text);
  const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  if (match && !saved) {
    saved = true;
    writeFileSync(tunnelUrlFile, `${match[0]}\n`, "utf8");
    console.log(`\n✅ נשמר קישור לטלפון ב-.tunnel-url:\n${match[0]}\n`);
    console.log("במחשב: פתחו שוב את הברקוד במחברת וסרוק מהטלפון.\n");
  }
}

child.stdout.on("data", maybeCaptureUrl);
child.stderr.on("data", maybeCaptureUrl);
child.on("error", (err) => {
  console.error("\n❌ לא הצלחתי להפעיל cloudflared:");
  console.error(err.message);
  console.error("\nודא שקובץ tools/cloudflared.exe קיים.\n");
  process.exit(1);
});
child.on("exit", (code) => {
  process.exit(code ?? 0);
});
