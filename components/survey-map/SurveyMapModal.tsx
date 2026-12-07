"use client";

import dynamic from "next/dynamic";
import type { FeatureCollection } from "geojson";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RadiusSelector } from "@/components/survey-map/RadiusSelector";
import {
  SurveyDetailsPanel,
  type LiveTilePlaces,
} from "@/components/survey-map/SurveyDetailsPanel";
import { SurveyGrid } from "@/components/survey-map/SurveyGrid";
import { SurveyMapLegend } from "@/components/survey-map/SurveyMapLegend";
import { SurveySearch } from "@/components/survey-map/SurveySearch";
import { parseTileNumberFromQuery } from "@/lib/survey-map/filePathUtils";
import { geocodeAddress } from "@/lib/survey-map/geocodingService";
import {
  getIndexEntry,
  getSurveyValidation,
  loadSurveyMapData,
  resolveTilesInRadius,
} from "@/lib/survey-map/surveyMapService";
import type {
  GeocodeResult,
  SurveyLocationIndex,
  SurveyTile,
  SurveyViewMode,
} from "@/lib/survey-map/types";

const cream = "#FFFDF7";

const GeographicMap = dynamic(
  () => import("@/components/survey-map/GeographicMap").then((m) => m.GeographicMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[280px] items-center justify-center rounded-xl border-2 border-black bg-white text-sm text-black/60">
        טוען מפה...
      </div>
    ),
  }
);

type SurveyMapModalProps = {
  open: boolean;
  onClose: () => void;
};

export function SurveyMapModal({ open, onClose }: SurveyMapModalProps) {
  const [viewMode, setViewMode] = useState<SurveyViewMode>("grid");
  const [tiles, setTiles] = useState<SurveyTile[]>([]);
  const [byTile, setByTile] = useState<Map<number, SurveyTile>>(new Map());
  const [collection, setCollection] = useState<FeatureCollection | null>(null);
  const [index, setIndex] = useState<SurveyLocationIndex>({ tiles: [] });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [highlightTiles, setHighlightTiles] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchAddress, setSearchAddress] = useState<string | null>(null);
  const [marker, setMarker] = useState<{ lat: number; lng: number } | null>(null);
  const [geocodeChoices, setGeocodeChoices] = useState<GeocodeResult[]>([]);
  const [radiusMeters, setRadiusMeters] = useState(0);
  const [radiusTiles, setRadiusTiles] = useState<number[]>([]);
  const [showLayer, setShowLayer] = useState(true);
  const [focusToken, setFocusToken] = useState(0);
  const [livePlaces, setLivePlaces] = useState<LiveTilePlaces | null>(null);
  const [livePlacesLoading, setLivePlacesLoading] = useState(false);
  const [livePlacesError, setLivePlacesError] = useState<string | null>(null);

  const basePath = process.env.NEXT_PUBLIC_SURVEY_MAPS_BASE_PATH;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingData(true);
    setLoadError(null);
    void loadSurveyMapData()
      .then((data) => {
        if (cancelled) return;
        setTiles(data.tiles);
        setByTile(data.byTile);
        setCollection(data.collection);
        setIndex(data.index);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : "שגיאה בטעינת הנתונים");
      })
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const selected = selectedTile != null ? byTile.get(selectedTile) ?? null : null;
  const neighbors = selected?.neighbors ?? [];
  const validation = useMemo(() => getSurveyValidation(tiles), [tiles]);
  const indexEntry = selectedTile != null ? getIndexEntry(index, selectedTile) : null;

  useEffect(() => {
    if (!selectedTile) {
      setLivePlaces(null);
      setLivePlacesError(null);
      setLivePlacesLoading(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setLivePlacesLoading(true);
    setLivePlacesError(null);

    void fetch(`/api/survey-map/streets?tile=${selectedTile}`, { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as LiveTilePlaces & { error?: string };
        if (cancelled) return;
        if (!res.ok) {
          setLivePlaces(null);
          setLivePlacesError(data.error ?? "נכשל בטעינת רחובות מ־GIS תל אביב");
          return;
        }
        setLivePlaces({
          streets: data.streets ?? [],
          neighborhoods: data.neighborhoods ?? [],
          addresses: data.addresses ?? [],
          source: data.source,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setLivePlaces(null);
        setLivePlacesError("שגיאת תקשורת מול GIS תל אביב");
      })
      .finally(() => {
        if (!cancelled) setLivePlacesLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [selectedTile]);

  const selectTile = useCallback((tile: number) => {
    setSelectedTile(tile);
    setHighlightTiles([tile]);
    setFocusToken((t) => t + 1);
  }, []);

  const clearSearch = () => {
    setQuery("");
    setSearchError(null);
    setSearchAddress(null);
    setMarker(null);
    setGeocodeChoices([]);
    setHighlightTiles(selectedTile != null ? [selectedTile] : []);
    setRadiusTiles([]);
  };

  const applyPointResult = async (
    lat: number,
    lng: number,
    displayName: string,
    radius: number
  ) => {
    const hits = await resolveTilesInRadius(lng, lat, radius);
    if (hits.length === 0) {
      setSearchError("המיקום מחוץ לגבולות שכבת מפות המדידה");
      setMarker({ lat, lng });
      setSearchAddress(displayName);
      setHighlightTiles([]);
      setRadiusTiles([]);
      return;
    }
    setSearchError(null);
    setMarker({ lat, lng });
    setSearchAddress(displayName);
    setHighlightTiles(hits);
    setRadiusTiles(hits);
    setSelectedTile(hits[0]);
    setFocusToken((t) => t + 1);
    setViewMode("map");
  };

  const handleSearch = async () => {
    const q = query.trim();
    if (!q) return;

    setSearchLoading(true);
    setSearchError(null);
    setGeocodeChoices([]);

    try {
      const tileNum = parseTileNumberFromQuery(q);
      if (tileNum != null) {
        if (!byTile.has(tileNum)) {
          setSearchError(`ריבוע ${tileNum} לא קיים בשכבה`);
          return;
        }
        setSearchAddress(null);
        setMarker(null);
        setRadiusTiles([]);
        selectTile(tileNum);
        return;
      }

      const { results, error } = await geocodeAddress(q);
      if (error && results.length === 0) {
        setSearchError(error);
        return;
      }
      if (results.length === 0) {
        setSearchError("לא נמצאה כתובת תואמת");
        return;
      }

      if (results.length > 1) {
        setGeocodeChoices(results);
        setSearchError("נמצאו מספר תוצאות – בחרו את הנכונה");
        return;
      }

      await applyPointResult(results[0].lat, results[0].lng, results[0].displayName, radiusMeters);
    } catch {
      setSearchError("שגיאת תקשורת בחיפוש");
    } finally {
      setSearchLoading(false);
    }
  };

  const handlePickGeocode = async (result: GeocodeResult) => {
    setGeocodeChoices([]);
    setSearchLoading(true);
    try {
      await applyPointResult(result.lat, result.lng, result.displayName, radiusMeters);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleRadiusChange = async (meters: number) => {
    setRadiusMeters(meters);
    if (!marker) return;
    setSearchLoading(true);
    try {
      await applyPointResult(marker.lat, marker.lng, searchAddress ?? "מיקום נבחר", meters);
    } finally {
      setSearchLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="סגור מפת גושים"
        onClick={onClose}
      />
      <div
        className="relative flex h-[90vh] w-[90vw] max-w-[1400px] flex-col gap-3 overflow-hidden rounded-2xl border-2 border-black p-3 sm:p-4 shadow-lg"
        style={{ backgroundColor: cream }}
        role="dialog"
        aria-modal="true"
        aria-label="מפת גושים – תל אביב"
        dir="rtl"
      >
        <div className="flex flex-row items-start justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-black">מפת גושים – תל אביב</h2>
            <p className="text-sm text-black/60">איתור מפות מדידה</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border-2 border-black px-3 py-1.5 text-sm text-black hover:bg-black/5"
            aria-label="סגור"
          >
            ✕
          </button>
        </div>

        {!validation.allVerified && tiles.length > 0 && (
          <p className="shrink-0 rounded-xl border border-amber-400 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            שכבת מפות המדידה נמצאת בשלב אימות
          </p>
        )}

        <SurveySearch
          value={query}
          onChange={setQuery}
          onSearch={() => void handleSearch()}
          onClear={clearSearch}
          loading={searchLoading || loadingData}
          error={searchError}
        />

        {geocodeChoices.length > 0 && (
          <ul className="shrink-0 max-h-28 overflow-y-auto rounded-xl border border-black/20 bg-white p-2 text-sm">
            {geocodeChoices.map((c) => (
              <li key={`${c.lat},${c.lng},${c.displayName}`}>
                <button
                  type="button"
                  className="w-full text-right px-2 py-1.5 hover:bg-black/5 rounded-lg"
                  onClick={() => void handlePickGeocode(c)}
                >
                  {c.displayName}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-row flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-2xl border-2 border-black overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`px-3 py-1.5 text-sm font-medium ${
                viewMode === "grid" ? "bg-black text-white" : "bg-transparent text-black hover:bg-black/5"
              }`}
            >
              מפת ריבועים
            </button>
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`px-3 py-1.5 text-sm font-medium border-r-2 border-black ${
                viewMode === "map" ? "bg-black text-white" : "bg-transparent text-black hover:bg-black/5"
              }`}
            >
              מפה גאוגרפית
            </button>
          </div>

          {viewMode === "map" && (
            <>
              <button
                type="button"
                onClick={() => setShowLayer((v) => !v)}
                className="rounded-2xl border-2 border-black px-3 py-1.5 text-sm hover:bg-black/5"
              >
                {showLayer ? "הסתר שכבת ריבועים" : "הצג שכבת ריבועים"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedTile(null);
                  setFocusToken((t) => t + 1);
                }}
                className="rounded-2xl border-2 border-black px-3 py-1.5 text-sm hover:bg-black/5"
              >
                חזרה לתצוגת העיר
              </button>
            </>
          )}
        </div>

        {marker && (
          <div className="shrink-0">
            <RadiusSelector
              radiusMeters={radiusMeters}
              onChange={(m) => void handleRadiusChange(m)}
              disabled={searchLoading}
            />
          </div>
        )}

        {loadError ? (
          <p className="text-sm text-red-700">{loadError}</p>
        ) : loadingData ? (
          <p className="text-sm text-black/60">טוען נתוני שכבה...</p>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[7fr_3fr] gap-3">
            <div className="min-h-0 flex flex-col">
              {viewMode === "grid" ? (
                <SurveyGrid
                  selectedTile={selectedTile}
                  neighborTiles={neighbors}
                  highlightTiles={highlightTiles}
                  onSelect={selectTile}
                />
              ) : (
                <GeographicMap
                  collection={collection}
                  selectedTile={selectedTile}
                  neighborTiles={neighbors}
                  highlightTiles={highlightTiles}
                  marker={marker}
                  radiusMeters={radiusMeters}
                  showLayer={showLayer}
                  onSelectTile={selectTile}
                  focusToken={focusToken}
                />
              )}
            </div>
            <div className="min-h-[220px] lg:min-h-0">
              <SurveyDetailsPanel
                tile={selected}
                indexEntry={indexEntry}
                livePlaces={livePlaces}
                livePlacesLoading={livePlacesLoading}
                livePlacesError={livePlacesError}
                searchAddress={searchAddress}
                radiusTiles={radiusTiles}
                onSelectNeighbor={selectTile}
                onFocusLandmark={(lat, lng) => {
                  setMarker({ lat, lng });
                  setViewMode("map");
                  setFocusToken((t) => t + 1);
                }}
                basePath={basePath}
              />
            </div>
          </div>
        )}

        <div className="shrink-0">
          <SurveyMapLegend
            total={validation.total || 76}
            verified={validation.verified}
            updatedLabel={index.updatedAt ?? undefined}
          />
        </div>
      </div>
    </div>
  );
}
