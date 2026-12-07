"use client";

import { useState } from "react";
import { joinSurveyFilePath } from "@/lib/survey-map/filePathUtils";
import type {
  SurveyLocationIndexEntry,
  SurveyTile,
  TelAvivTilePlaces,
} from "@/lib/survey-map/types";

const cream = "#FFFDF7";

export type LiveTilePlaces = Omit<TelAvivTilePlaces, "source"> & { source?: string };

type SurveyDetailsPanelProps = {
  tile: SurveyTile | null;
  indexEntry: SurveyLocationIndexEntry | null;
  livePlaces?: LiveTilePlaces | null;
  livePlacesLoading?: boolean;
  livePlacesError?: string | null;
  searchAddress?: string | null;
  radiusTiles?: number[];
  onSelectNeighbor: (tile: number) => void;
  onFocusLandmark?: (lat: number, lng: number) => void;
  basePath?: string;
};

async function copyText(text: string) {
  await navigator.clipboard.writeText(text);
}

export function SurveyDetailsPanel({
  tile,
  indexEntry,
  livePlaces,
  livePlacesLoading,
  livePlacesError,
  searchAddress,
  radiusTiles = [],
  onSelectNeighbor,
  onFocusLandmark,
  basePath,
}: SurveyDetailsPanelProps) {
  const [streetFilter, setStreetFilter] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const handleCopy = async (label: string, value: string) => {
    await copyText(value);
    setCopied(label);
    window.setTimeout(() => setCopied(null), 1500);
  };

  if (!tile) {
    return (
      <aside
        className="h-full rounded-xl border-2 border-black p-4 text-sm text-black/60"
        style={{ backgroundColor: cream }}
        dir="rtl"
        aria-label="פרטי ריבוע"
      >
        בחרו ריבוע במפה או חפשו כתובת / מספר ריבוע.
      </aside>
    );
  }

  const fullPath = joinSurveyFilePath(basePath, tile.filename);

  const gisStreets = livePlaces?.streets?.map((s) => s.name) ?? [];
  const indexStreets = indexEntry?.streets ?? [];
  const streetNames = (gisStreets.length > 0 ? gisStreets : indexStreets).filter((s) =>
    streetFilter.trim() ? s.includes(streetFilter.trim()) : true
  );

  const neighborhoods =
    livePlaces?.neighborhoods?.map((n) => n.name) ?? indexEntry?.neighborhoods ?? [];
  const landmarks = indexEntry?.landmarks ?? [];
  const addresses = livePlaces?.addresses ?? [];

  return (
    <aside
      className="h-full min-h-0 overflow-y-auto rounded-xl border-2 border-black p-4 flex flex-col gap-4"
      style={{ backgroundColor: cream }}
      dir="rtl"
      aria-label={`פרטי ריבוע ${tile.tile}`}
    >
      <div>
        <h3 className="text-lg font-semibold text-black">ריבוע {tile.tile}</h3>
        <p className="text-sm text-black/70 mt-1">קובץ: {tile.filename}</p>
        {searchAddress ? (
          <p className="text-sm text-black/70 mt-1">כתובת שנמצאה: {searchAddress}</p>
        ) : null}
        <p className="text-xs text-black/50 mt-2">
          אימות: {tile.boundsVerified ? "מאומת" : "בשלב אימות"}
          {tile.sourceBounds
            ? ` · שטח מקור משוער ~1 קמ״ר`
            : " · שטח משוער ~1 קמ״ר"}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => void handleCopy("file", tile.filename)}
          className="rounded-2xl border-2 border-black bg-black text-white text-sm font-medium px-3 py-2 hover:bg-black/90"
        >
          {copied === "file" ? "הועתק!" : "העתק שם קובץ"}
        </button>
        {fullPath ? (
          <button
            type="button"
            onClick={() => void handleCopy("path", fullPath)}
            className="rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-3 py-2 hover:bg-black/5"
          >
            {copied === "path" ? "הועתק!" : "העתק נתיב קובץ"}
          </button>
        ) : (
          <p className="text-xs text-black/50">
            להעתקת נתיב מלא הגדירו NEXT_PUBLIC_SURVEY_MAPS_BASE_PATH ב־.env.local
          </p>
        )}
      </div>

      {radiusTiles.length > 1 && (
        <div>
          <h4 className="text-sm font-semibold text-black mb-1">קבצים ברדיוס</h4>
          <ul className="flex flex-col gap-1 text-sm">
            {radiusTiles.map((t) => (
              <li key={t}>
                <button
                  type="button"
                  className="text-black hover:underline"
                  onClick={() => onSelectNeighbor(t)}
                >
                  827-{t}.dwg
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h4 className="text-sm font-semibold text-black mb-1">ריבועים סמוכים</h4>
        {tile.neighbors.length === 0 ? (
          <p className="text-xs text-black/50">אין שכנים בגריד</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {tile.neighbors.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onSelectNeighbor(n)}
                className="rounded-xl border border-sky-400 bg-sky-100 px-2.5 py-1 text-xs font-medium text-black hover:bg-sky-200"
              >
                {n}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="flex flex-row items-center justify-between gap-2 mb-1">
          <h4 className="text-sm font-semibold text-black">רחובות</h4>
          {livePlaces?.source ? (
            <span className="text-[10px] text-black/40">GIS ת״א</span>
          ) : null}
        </div>
        {livePlacesLoading ? (
          <p className="text-xs text-black/50">טוען רחובות מ־GIS תל אביב...</p>
        ) : livePlacesError ? (
          <p className="text-xs text-red-700">{livePlacesError}</p>
        ) : streetNames.length === 0 ? (
          <p className="text-xs text-black/50">לא נמצאו רחובות לריבוע זה</p>
        ) : (
          <>
            <input
              type="search"
              value={streetFilter}
              onChange={(e) => setStreetFilter(e.target.value)}
              placeholder="סינון רחובות..."
              className="mb-2 w-full rounded-lg border border-black/20 bg-white px-2 py-1.5 text-sm"
              aria-label="סינון רחובות"
            />
            <ul className="max-h-40 overflow-y-auto text-sm text-black space-y-0.5">
              {streetNames.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <p className="text-[10px] text-black/40 mt-1">{streetNames.length} רחובות</p>
          </>
        )}
      </div>

      <div>
        <h4 className="text-sm font-semibold text-black mb-1">דוגמאות כתובות</h4>
        {livePlacesLoading ? (
          <p className="text-xs text-black/50">טוען...</p>
        ) : addresses.length === 0 ? (
          <p className="text-xs text-black/50">אין דגימות כתובות לריבוע זה</p>
        ) : (
          <ul className="max-h-28 overflow-y-auto flex flex-col gap-1 text-sm">
            {addresses.slice(0, 40).map((addr) => (
              <li key={`${addr.fullAddress}-${addr.lat}-${addr.lng}`}>
                {addr.lat != null && addr.lng != null && onFocusLandmark ? (
                  <button
                    type="button"
                    className="text-black hover:underline text-right"
                    onClick={() => onFocusLandmark(addr.lat!, addr.lng!)}
                  >
                    {addr.fullAddress}
                  </button>
                ) : (
                  <span>{addr.fullAddress}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h4 className="text-sm font-semibold text-black mb-1">אתרים מרכזיים</h4>
        {landmarks.length === 0 ? (
          <p className="text-xs text-black/50">אין נתוני אתרים לריבוע זה עדיין</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {landmarks.map((lm) => (
              <li key={`${lm.name}-${lm.lat}-${lm.lng}`}>
                {lm.lat != null && lm.lng != null && onFocusLandmark ? (
                  <button
                    type="button"
                    className="text-black hover:underline"
                    onClick={() => onFocusLandmark(lm.lat!, lm.lng!)}
                  >
                    {lm.name}
                    {lm.category ? ` (${lm.category})` : ""}
                  </button>
                ) : (
                  <span>
                    {lm.name}
                    {lm.category ? ` (${lm.category})` : ""}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h4 className="text-sm font-semibold text-black mb-1">שכונות</h4>
        {livePlacesLoading ? (
          <p className="text-xs text-black/50">טוען...</p>
        ) : neighborhoods.length === 0 ? (
          <p className="text-xs text-black/50">לא נמצאו שכונות חופפות</p>
        ) : (
          <p className="text-sm text-black">{neighborhoods.join(" · ")}</p>
        )}
      </div>
    </aside>
  );
}
