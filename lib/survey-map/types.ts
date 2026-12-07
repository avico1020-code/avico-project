export type SurveyTileId = number;

export type SurveyTileFeatureProperties = {
  tile: number;
  filename: string;
  source_bounds?: [number, number, number, number];
  bounds_verified?: boolean;
  crs_assumed?: string;
};

export type SurveyTile = {
  id: SurveyTileId;
  tile: number;
  filename: string;
  boundsVerified: boolean;
  crsAssumed?: string;
  sourceBounds?: [number, number, number, number];
  /** [lng, lat] */
  center: [number, number];
  neighbors: number[];
};

export type SurveyLocationIndexEntry = {
  tile: number;
  streets?: string[];
  addresses?: Array<{ street: string; number?: string; lat?: number; lng?: number }>;
  landmarks?: Array<{
    name: string;
    category?: string;
    lat?: number;
    lng?: number;
  }>;
  neighborhoods?: string[];
  updatedAt?: string;
  source?: string;
};

export type SurveyLocationIndex = {
  updatedAt?: string;
  source?: string;
  tiles: SurveyLocationIndexEntry[];
};

export type GeocodeResult = {
  displayName: string;
  lat: number;
  lng: number;
  importance?: number;
};

export type SurveySearchKind = "tile" | "address" | "unknown";

export type SurveyViewMode = "grid" | "map";

export type TelAvivStreetHit = {
  name: string;
  code?: number;
  englishName?: string;
  kind?: string;
};

export type TelAvivNeighborhoodHit = {
  name: string;
  code?: number;
};

export type TelAvivAddressHit = {
  fullAddress: string;
  street: string;
  houseNumber?: string;
  lat?: number;
  lng?: number;
};

export type TelAvivTilePlaces = {
  streets: TelAvivStreetHit[];
  neighborhoods: TelAvivNeighborhoodHit[];
  addresses: TelAvivAddressHit[];
  source: string;
};
