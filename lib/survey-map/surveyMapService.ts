import type { FeatureCollection } from "geojson";
import {
  buildSurveyTiles,
  findTileContainingPoint,
  findTilesIntersectingCircle,
  validationStatus,
} from "@/lib/survey-map/spatialService";
import type { SurveyLocationIndex, SurveyTile } from "@/lib/survey-map/types";

const GRID_URL = "/data/survey-map/tel_aviv_grid.geojson";
const INDEX_URL = "/data/survey-map/surveyLocationIndex.json";

let cache:
  | {
      collection: FeatureCollection;
      tiles: SurveyTile[];
      byTile: Map<number, SurveyTile>;
      featuresByTile: ReturnType<typeof buildSurveyTiles>["featuresByTile"];
      index: SurveyLocationIndex;
    }
  | null = null;

export async function loadSurveyMapData() {
  if (cache) return cache;

  const [gridRes, indexRes] = await Promise.all([
    fetch(GRID_URL),
    fetch(INDEX_URL).catch(() => null),
  ]);

  if (!gridRes.ok) {
    throw new Error("נכשל בטעינת שכבת מפות המדידה");
  }

  const collection = (await gridRes.json()) as FeatureCollection;
  const built = buildSurveyTiles(collection);

  let index: SurveyLocationIndex = { tiles: [] };
  if (indexRes?.ok) {
    try {
      index = (await indexRes.json()) as SurveyLocationIndex;
    } catch {
      index = { tiles: [] };
    }
  }

  cache = {
    collection,
    tiles: built.tiles,
    byTile: built.byTile,
    featuresByTile: built.featuresByTile,
    index,
  };
  return cache;
}

/** שירות עצמאי לזיהוי ריבוע לפי נקודה – לשימוש עתידי בפרויקטים */
export async function resolveTileForPoint(lng: number, lat: number): Promise<number | null> {
  const data = await loadSurveyMapData();
  return findTileContainingPoint(data.featuresByTile, lng, lat);
}

export async function resolveTilesInRadius(
  lng: number,
  lat: number,
  radiusMeters: number
): Promise<number[]> {
  const data = await loadSurveyMapData();
  return findTilesIntersectingCircle(data.featuresByTile, lng, lat, radiusMeters);
}

export function getSurveyValidation(tiles: SurveyTile[]) {
  return validationStatus(tiles);
}

export function getIndexEntry(index: SurveyLocationIndex, tile: number) {
  return index.tiles.find((t) => t.tile === tile) ?? null;
}
