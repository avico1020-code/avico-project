/**
 * סקריפט אופציונלי לבניית אינדקס רחובות/אתרים לפי Overpass.
 * לא מופעל אוטומטית – להרצה ידנית בעתיד:
 *   bun scripts/build-survey-location-index.mjs
 *
 * כרגע כותב מבנה ריק תואם ל-surveyLocationIndex.json
 * כדי לא להמציא נתונים גאוגרפיים.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "data", "survey-map", "surveyLocationIndex.json");

const payload = {
  updatedAt: null,
  source: null,
  tiles: [],
  note: "הרחיבו כאן עם Overpass/שכבות עירוניות מתועדות – ללא נתונים מומצאים",
};

writeFileSync(out, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(`Wrote empty index stub to ${out}`);
