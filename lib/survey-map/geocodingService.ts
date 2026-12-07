import type { GeocodeResult } from "@/lib/survey-map/types";

/**
 * שכבת Geocoding בלתי־תלויה ב־UI.
 * כרגע: Nominatim דרך /api/geocode (לחיצת חיפוש בלבד).
 * ניתן להחליף ספק בעתיד בלי לשנות את הקומפוננטות.
 */
export async function geocodeAddress(
  query: string,
  signal?: AbortSignal
): Promise<{ results: GeocodeResult[]; error?: string }> {
  const q = query.trim();
  if (!q) return { results: [], error: "חסרה מחרוזת חיפוש" };

  const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`, { signal });
  const data = (await res.json()) as { results?: GeocodeResult[]; error?: string };

  if (!res.ok) {
    return { results: [], error: data.error ?? "שגיאה בחיפוש הכתובת" };
  }

  return { results: data.results ?? [] };
}
