import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "@techstark", "opencv-js", "dist", "opencv.js");
const destDir = join(root, "public", "opencv");
const dest = join(destDir, "opencv.js");

if (!existsSync(src)) {
  console.warn("⚠️  @techstark/opencv-js לא מותקן — מדלגים על העתקת OpenCV.");
  process.exit(0);
}

mkdirSync(destDir, { recursive: true });
copyFileSync(src, dest);
console.log("✅ הועתק OpenCV.js אל public/opencv/opencv.js");
