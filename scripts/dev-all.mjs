/**
 * מפעיל יחד:
 * 1) Convex backend  → bunx convex dev
 * 2) Next.js app     → bun dev
 *
 * שימוש: bun run dev:all
 */
import { spawn } from "node:child_process";

const children = [];

function run(command, args, name) {
  const child = spawn(command, args, {
    stdio: "inherit",
    shell: true,
    env: process.env,
  });
  child.on("exit", (code, signal) => {
    console.log(`\n[${name}] exited code=${code} signal=${signal ?? ""}`);
    for (const other of children) {
      if (other !== child && !other.killed) {
        other.kill("SIGTERM");
      }
    }
    process.exit(code ?? 1);
  });
  children.push(child);
  return child;
}

console.log("🚀 מפעיל Convex + Next.js...\n");
console.log("  • bunx convex dev");
console.log("  • bun dev\n");
console.log("פתחו: http://localhost:3000\n");

run("bunx", ["convex", "dev"], "convex");
run("bun", ["run", "dev"], "next");

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
