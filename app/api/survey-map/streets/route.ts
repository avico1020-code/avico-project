import { NextResponse } from "next/server";
import {
  fetchPlacesForTilePolygon,
  loadTileFeatureFromDisk,
  reverseGeocodeClosestAddress,
} from "@/lib/survey-map/telAvivGisService";

const cache = new Map<string, { at: number; body: unknown }>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 6;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tileParam = searchParams.get("tile");
  const lngParam = searchParams.get("lng");
  const latParam = searchParams.get("lat");

  // מצב נקודה בודדת – כתובת קרובה לפי קואורדינטות
  if (lngParam != null && latParam != null) {
    const lng = Number(lngParam);
    const lat = Number(latParam);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      return NextResponse.json({ error: "קואורדינטות לא תקינות" }, { status: 400 });
    }
    const cacheKey = `pt:${lng.toFixed(5)},${lat.toFixed(5)}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
      return NextResponse.json(cached.body);
    }
    const closest = await reverseGeocodeClosestAddress(lng, lat);
    const body = { closest, source: "gisn.tel-aviv.gov.il/GisOpenData" };
    cache.set(cacheKey, { at: Date.now(), body });
    return NextResponse.json(body);
  }

  const tile = Number(tileParam);
  if (!Number.isFinite(tile) || tile < 1 || tile > 76) {
    return NextResponse.json({ error: "חסר מספר ריבוע תקין (1–76)" }, { status: 400 });
  }

  const cacheKey = `tile:${tile}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return NextResponse.json(cached.body);
  }

  try {
    const feature = await loadTileFeatureFromDisk(tile);
    if (!feature) {
      return NextResponse.json({ error: `ריבוע ${tile} לא נמצא בשכבה` }, { status: 404 });
    }

    const places = await fetchPlacesForTilePolygon(feature);
    const body = { tile, ...places };
    cache.set(cacheKey, { at: Date.now(), body });
    return NextResponse.json(body);
  } catch {
    return NextResponse.json({ error: "שגיאה בפנייה ל־GIS תל אביב" }, { status: 502 });
  }
}
