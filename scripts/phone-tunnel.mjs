import { spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tunnelUrlFile = join(root, ".tunnel-url");
const localBinary = join(root, "tools", "cloudflared.exe");
const cloudflaredBin = existsSync(localBinary) ? localBinary : "cloudflared";

if (!existsSync(localBinary)) {
  console.warn("⚠️  לא נמצא tools/cloudflared.exe — מנסה cloudflared מה-PATH.\n");
}

console.log("🚀 מפעיל מנהרה לטלפון...\n");

const child = spawn(cloudflaredBin, ["tunnel", "--url", "http://localhost:3000"], {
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
    console.log("פתח שוב את הברקוד במחברת וסרוק מהטלפון.\n");
  }
}

child.stdout.on("data", maybeCaptureUrl);
child.stderr.on("data", maybeCaptureUrl);
child.on("error", (err) => {
  console.error("\n❌ לא הצלחתי להפעיל cloudflared:");
  console.error(err.message);
  console.error("\nודא שקובץ tools/cloudflared.exe קיים, או התקן cloudflared מחדש.\n");
  process.exit(1);
});
child.on("exit", (code) => {
  process.exit(code ?? 0);
});
