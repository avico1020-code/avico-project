import booleanIntersects from "@turf/boolean-intersects";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import circle from "@turf/circle";
import { point } from "@turf/helpers";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { getGridNeighbors } from "@/lib/survey-map/surveyGridLayout";
import type { SurveyTile, SurveyTileFeatureProperties } from "@/lib/survey-map/types";

type TilePoly = Feature<Polygon | MultiPolygon, SurveyTileFeatureProperties>;

function featureCenter(feature: TilePoly): [number, number] {
  const geom = feature.geometry;
  let ring: number[][] = [];
  if (geom.type === "Polygon") {
    ring = geom.coordinates[0] ?? [];
  } else {
    ring = geom.coordinates[0]?.[0] ?? [];
  }
  if (ring.length === 0) return [34.78, 32.08];
  let sumLng = 0;
  let sumLat = 0;
  let n = 0;
  for (const c of ring) {
    if (c.length < 2) continue;
    sumLng += c[0];
    sumLat += c[1];
    n += 1;
  }
  if (n === 0) return [34.78, 32.08];
  return [sumLng / n, sumLat / n];
}

export function buildSurveyTiles(
  collection: FeatureCollection
): { tiles: SurveyTile[]; byTile: Map<number, SurveyTile>; featuresByTile: Map<number, TilePoly> } {
  const tiles: SurveyTile[] = [];
  const byTile = new Map<number, SurveyTile>();
  const featuresByTile = new Map<number, TilePoly>();

  for (const f of collection.features) {
    if (!f.geometry || (f.geometry.type !== "Polygon" && f.geometry.type !== "MultiPolygon")) {
      continue;
    }
    const props = (f.properties ?? {}) as SurveyTileFeatureProperties;
    const tileNum = Number(props.tile);
    if (!Number.isFinite(tileNum) || tileNum < 1 || tileNum > 76) continue;

    const feature = f as TilePoly;
    featuresByTile.set(tileNum, feature);

    const surveyTile: SurveyTile = {
      id: tileNum,
      tile: tileNum,
      filename: props.filename || `827-${tileNum}.dwg`,
      boundsVerified: props.bounds_verified === true,
      crsAssumed: props.crs_assumed,
      sourceBounds: props.source_bounds,
      center: featureCenter(feature),
      neighbors: getGridNeighbors(tileNum),
    };
    tiles.push(surveyTile);
    byTile.set(tileNum, surveyTile);
  }

  tiles.sort((a, b) => a.tile - b.tile);
  return { tiles, byTile, featuresByTile };
}

export function findTileContainingPoint(
  featuresByTile: Map<number, TilePoly>,
  lng: number,
  lat: number
): number | null {
  const pt = point([lng, lat]);
  const hits: number[] = [];
  for (const [tile, feature] of featuresByTile) {
    try {
      if (booleanPointInPolygon(pt, feature)) hits.push(tile);
    } catch {
      // פוליגון לא תקין – מדלגים
    }
  }
  if (hits.length === 0) return null;
  hits.sort((a, b) => a - b);
  return hits[0];
}

export function findTilesIntersectingCircle(
  featuresByTile: Map<number, TilePoly>,
  lng: number,
  lat: number,
  radiusMeters: number
): number[] {
  if (radiusMeters <= 0) {
    const single = findTileContainingPoint(featuresByTile, lng, lat);
    return single ? [single] : [];
  }

  const searchCircle = circle([lng, lat], radiusMeters, {
    units: "meters",
    steps: 64,
  });

  const hits: number[] = [];
  for (const [tile, feature] of featuresByTile) {
    try {
      if (booleanIntersects(searchCircle, feature)) hits.push(tile);
    } catch {
      // פוליגון לא תקין – מדלגים
    }
  }

  return hits.sort((a, b) => a - b);
}

export function validationStatus(tiles: SurveyTile[]): {
  total: number;
  verified: number;
  allVerified: boolean;
} {
  const verified = tiles.filter((t) => t.boundsVerified).length;
  return {
    total: tiles.length,
    verified,
    allVerified: tiles.length === 76 && verified === 76,
  };
}
