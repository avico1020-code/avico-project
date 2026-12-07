import { NextResponse } from "next/server";

type NominatimItem = {
  display_name?: string;
  lat?: string;
  lon?: string;
  importance?: number;
};

const cache = new Map<string, { at: number; results: Array<{ displayName: string; lat: number; lng: number; importance?: number }> }>();
const CACHE_TTL_MS = 1000 * 60 * 60;
const USER_AGENT = "AvicoSurveyMap/1.0 (office survey map locator; contact: local-dev)";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (!q) {
    return NextResponse.json({ error: "חסרה מחרוזת חיפוש" }, { status: 400 });
  }

  const cacheKey = q.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return NextResponse.json({ results: cached.results, cached: true });
  }

  // Nominatim: חיפוש חד־פעמי בלחיצה, לא autocomplete
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q.includes("תל אביב") || q.toLowerCase().includes("tel aviv") ? q : `${q}, תל אביב-יפו, ישראל`);
  url.searchParams.set("format", "json");
  url.searchParams.set("addressdetails", "0");
  url.searchParams.set("limit", "5");
  url.searchParams.set("countrycodes", "il");

  try {
    const res = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
      // Nominatim מבקש לא יותר מבקשה אחת בשנייה – cache מפחית עומס
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "שגיאת תקשורת עם ספק החיפוש", status: res.status },
        { status: 502 }
      );
    }

    const data = (await res.json()) as NominatimItem[];
    const results = (Array.isArray(data) ? data : [])
      .map((item) => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        return {
          displayName: item.display_name ?? q,
          lat,
          lng,
          importance: item.importance,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    cache.set(cacheKey, { at: Date.now(), results });
    return NextResponse.json({ results, cached: false });
  } catch {
    return NextResponse.json({ error: "שגיאת תקשורת עם ספק החיפוש" }, { status: 502 });
  }
}
