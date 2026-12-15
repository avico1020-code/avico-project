import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "@techstark", "opencv-js", "dist", "opencv.js");
const destDir = join(root, "public", "opencv");
const dest = join(destDir, "opencv.js");

const strict =
  process.argv.includes("--strict") ||
  process.env.OPENCV_COPY_STRICT === "1" ||
  process.env.CI === "true" ||
  process.env.VERCEL === "1" ||
  process.env.NODE_ENV === "production";

function fail(message) {
  console.error(`❌ ${message}`);
  process.exit(1);
}

if (!existsSync(src)) {
  const msg =
    "@techstark/opencv-js לא נמצא ב-node_modules — לא ניתן להעתיק את OpenCV.js. " +
    "הריצו bun install ואז נסו שוב.";
  if (strict) {
    fail(msg);
  }
  console.warn(`⚠️  ${msg} (מדלגים — לא strict)`);
  process.exit(0);
}

mkdirSync(destDir, { recursive: true });
copyFileSync(src, dest);

if (!existsSync(dest)) {
  fail(`ההעתקה נכשלה — הקובץ לא קיים ב־${dest}`);
}

const sizeMb = (statSync(dest).size / (1024 * 1024)).toFixed(1);
console.log(`✅ OpenCV.js הועתק אל public/opencv/opencv.js (${sizeMb} MB)`);
