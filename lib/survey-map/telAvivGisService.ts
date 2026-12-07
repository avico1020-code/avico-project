import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Feature, FeatureCollection, Polygon } from "geojson";
import { bboxWgs84ToItm, wgs84ToItm } from "@/lib/survey-map/coordinateUtils";
import type {
  TelAvivAddressHit,
  TelAvivNeighborhoodHit,
  TelAvivStreetHit,
  TelAvivTilePlaces,
} from "@/lib/survey-map/types";

const IVIEW2 = "https://gisn.tel-aviv.gov.il/arcgis/rest/services/IView2/MapServer";
const STREETS_LAYER = 507; // צירי רחוב
const NEIGHBORHOODS_LAYER = 511; // שכונות
const ADDRESSES_LAYER = 527; // כתובות
const CLOSEST_ADDRESS =
  "https://gisn.tel-aviv.gov.il/GisOpenData/service.asmx/GetAddressClosestToItm2";

export type {
  TelAvivAddressHit,
  TelAvivNeighborhoodHit,
  TelAvivStreetHit,
  TelAvivTilePlaces,
};

function featureBboxWgs84(feature: Feature): [number, number, number, number] | null {
  const geom = feature.geometry;
  if (!geom || geom.type !== "Polygon") return null;
  const ring = (geom as Polygon).coordinates[0] ?? [];
  if (ring.length === 0) return null;
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const c of ring) {
    if (c.length < 2) continue;
    minLng = Math.min(minLng, c[0]);
    minLat = Math.min(minLat, c[1]);
    maxLng = Math.max(maxLng, c[0]);
    maxLat = Math.max(maxLat, c[1]);
  }
  if (!Number.isFinite(minLng)) return null;
  return [minLng, minLat, maxLng, maxLat];
}

function featureCenterWgs84(feature: Feature): [number, number] | null {
  const bbox = featureBboxWgs84(feature);
  if (!bbox) return null;
  return [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
}

async function queryLayerEnvelope(opts: {
  layerId: number;
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
  outFields: string;
  where?: string;
  resultRecordCount?: number;
}): Promise<Array<Record<string, unknown>>> {
  const params = new URLSearchParams({
    where: opts.where ?? "1=1",
    geometry: `${opts.xmin},${opts.ymin},${opts.xmax},${opts.ymax}`,
    geometryType: "esriGeometryEnvelope",
    inSR: "2039",
    spatialRel: "esriSpatialRelIntersects",
    outFields: opts.outFields,
    returnGeometry: "false",
    f: "json",
    resultRecordCount: String(opts.resultRecordCount ?? 500),
  });

  const res = await fetch(`${IVIEW2}/${opts.layerId}/query?${params.toString()}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: 3600 },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    features?: Array<{ attributes?: Record<string, unknown> }>;
    error?: unknown;
  };
  if (!Array.isArray(data.features)) return [];
  return data.features
    .map((f) => f.attributes)
    .filter((a): a is Record<string, unknown> => Boolean(a));
}

function isUsefulStreetName(name: unknown): name is string {
  if (typeof name !== "string") return false;
  const t = name.trim();
  if (t.length < 2) return false;
  if (t === "0" || t.toUpperCase() === "UKNOWN" || t.toUpperCase() === "UNKNOWN") return false;
  if (/^\d+$/.test(t)) return false;
  return true;
}

export async function fetchPlacesForTilePolygon(
  feature: Feature
): Promise<TelAvivTilePlaces> {
  const bboxWgs = featureBboxWgs84(feature);
  if (!bboxWgs) {
    return { streets: [], neighborhoods: [], addresses: [], source: "gisn.tel-aviv.gov.il" };
  }

  const [xmin, ymin, xmax, ymax] = bboxWgs84ToItm(bboxWgs);

  const [streetRows, neighborhoodRows, addressRows] = await Promise.all([
    queryLayerEnvelope({
      layerId: STREETS_LAYER,
      xmin,
      ymin,
      xmax,
      ymax,
      outFields: "t_rechov,k_rechov,shem_angli,t_sug",
      where: "t_rechov IS NOT NULL",
      resultRecordCount: 1000,
    }),
    queryLayerEnvelope({
      layerId: NEIGHBORHOODS_LAYER,
      xmin,
      ymin,
      xmax,
      ymax,
      outFields: "shem_shchuna,ms_shchuna",
      resultRecordCount: 50,
    }),
    queryLayerEnvelope({
      layerId: ADDRESSES_LAYER,
      xmin,
      ymin,
      xmax,
      ymax,
      outFields: "t_rechov,ms_bayit,t_bayit_veknisa,t_ktovet_melea,lon,lat",
      resultRecordCount: 80,
    }),
  ]);

  const streetMap = new Map<string, TelAvivStreetHit>();
  for (const row of streetRows) {
    if (!isUsefulStreetName(row.t_rechov)) continue;
    const name = String(row.t_rechov).trim();
    if (streetMap.has(name)) continue;
    streetMap.set(name, {
      name,
      code: typeof row.k_rechov === "number" ? row.k_rechov : undefined,
      englishName:
        typeof row.shem_angli === "string" && row.shem_angli.trim()
          ? row.shem_angli.trim()
          : undefined,
      kind: typeof row.t_sug === "string" ? row.t_sug : undefined,
    });
  }

  const neighborhoods: TelAvivNeighborhoodHit[] = [];
  const seenNb = new Set<string>();
  for (const row of neighborhoodRows) {
    const name = typeof row.shem_shchuna === "string" ? row.shem_shchuna.trim() : "";
    if (!name || seenNb.has(name)) continue;
    seenNb.add(name);
    neighborhoods.push({
      name,
      code: typeof row.ms_shchuna === "number" ? row.ms_shchuna : undefined,
    });
  }

  const addresses: TelAvivAddressHit[] = [];
  for (const row of addressRows) {
    const street = typeof row.t_rechov === "string" ? row.t_rechov.trim() : "";
    const full =
      typeof row.t_ktovet_melea === "string" && row.t_ktovet_melea.trim()
        ? row.t_ktovet_melea.trim()
        : street
          ? `${street} ${String(row.t_bayit_veknisa ?? row.ms_bayit ?? "").trim()}`.trim()
          : "";
    if (!full) continue;
    addresses.push({
      fullAddress: full,
      street,
      houseNumber:
        typeof row.t_bayit_veknisa === "string"
          ? row.t_bayit_veknisa.trim()
          : row.ms_bayit != null
            ? String(row.ms_bayit)
            : undefined,
      lat: typeof row.lat === "number" ? row.lat : undefined,
      lng: typeof row.lon === "number" ? row.lon : undefined,
    });
  }

  // אם אין רחובות מהשכבה – ניסיון נקודתי במרכז הריבוע
  if (streetMap.size === 0) {
    const center = featureCenterWgs84(feature);
    if (center) {
      const closest = await reverseGeocodeClosestAddress(center[0], center[1]);
      if (closest?.street) {
        streetMap.set(closest.street, { name: closest.street });
        if (closest.fullAddress) addresses.unshift(closest);
      }
    }
  }

  const streets = [...streetMap.values()].sort((a, b) => a.name.localeCompare(b.name, "he"));

  return {
    streets,
    neighborhoods: neighborhoods.sort((a, b) => a.name.localeCompare(b.name, "he")),
    addresses,
    source: "gisn.tel-aviv.gov.il (IView2 + GisOpenData)",
  };
}

export async function reverseGeocodeClosestAddress(
  lng: number,
  lat: number,
  radiusMeters = 150
): Promise<TelAvivAddressHit | null> {
  const [x, y] = wgs84ToItm(lng, lat);
  const url = new URL(CLOSEST_ADDRESS);
  url.searchParams.set("x", String(x));
  url.searchParams.set("y", String(y));
  url.searchParams.set("radius", String(radiusMeters));
  url.searchParams.set("closestStreetOnly", "0");

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/xml, text/xml, */*" },
    next: { revalidate: 3600 },
  });
  if (!res.ok) return null;
  const xml = await res.text();
  const match = xml.match(/<string[^>]*>([\s\S]*?)<\/string>/i);
  if (!match?.[1]) return null;

  try {
    const parsed = JSON.parse(match[1]) as {
      attributes?: {
        t_rechov?: string;
        t_ktovet_melea?: string;
        t_bayit_veknisa?: string;
        ms_bayit?: number;
      };
      geometry?: { lon?: number; lat?: number };
    };
    const street = parsed.attributes?.t_rechov?.trim() ?? "";
    const full =
      parsed.attributes?.t_ktovet_melea?.trim() ||
      (street
        ? `${street} ${parsed.attributes?.t_bayit_veknisa ?? parsed.attributes?.ms_bayit ?? ""}`.trim()
        : "");
    if (!full && !street) return null;
    return {
      fullAddress: full || street,
      street,
      houseNumber: parsed.attributes?.t_bayit_veknisa?.trim(),
      lat: parsed.geometry?.lat,
      lng: parsed.geometry?.lon,
    };
  } catch {
    return null;
  }
}

export async function loadTileFeatureFromDisk(tile: number): Promise<Feature | null> {
  const filePath = path.join(
    process.cwd(),
    "public",
    "data",
    "survey-map",
    "tel_aviv_grid.geojson"
  );
  const raw = await readFile(filePath, "utf8");
  const collection = JSON.parse(raw) as FeatureCollection;
  const feature = collection.features.find(
    (f) => Number((f.properties as { tile?: number } | null)?.tile) === tile
  );
  return feature ?? null;
}
