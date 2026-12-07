"use client";

import type { FeatureCollection } from "geojson";
import L from "leaflet";
import { useEffect, useMemo } from "react";
import {
  Circle,
  GeoJSON,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

type GeographicMapProps = {
  collection: FeatureCollection | null;
  selectedTile: number | null;
  neighborTiles: number[];
  highlightTiles: number[];
  marker?: { lat: number; lng: number } | null;
  radiusMeters?: number;
  showLayer: boolean;
  onSelectTile: (tile: number) => void;
  focusToken?: number;
};

function FitOrFocus({
  collection,
  selectedTile,
  focusToken,
}: {
  collection: FeatureCollection | null;
  selectedTile: number | null;
  focusToken?: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!collection) return;

    if (selectedTile != null) {
      const feature = collection.features.find(
        (f) => Number((f.properties as { tile?: number } | null)?.tile) === selectedTile
      );
      if (feature?.geometry) {
        try {
          const layer = L.geoJSON(feature as GeoJSON.GeoJsonObject);
          const bounds = layer.getBounds();
          if (bounds.isValid()) {
            map.fitBounds(bounds.pad(0.35));
            return;
          }
        } catch {
          // fall through
        }
      }
    }

    try {
      const layer = L.geoJSON(collection as GeoJSON.GeoJsonObject);
      const bounds = layer.getBounds();
      if (bounds.isValid()) map.fitBounds(bounds.pad(0.08));
    } catch {
      map.setView([32.0853, 34.7818], 12);
    }
  }, [collection, selectedTile, focusToken, map]);

  return null;
}

const defaultMarkerIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export function GeographicMap({
  collection,
  selectedTile,
  neighborTiles,
  highlightTiles,
  marker,
  radiusMeters = 0,
  showLayer,
  onSelectTile,
  focusToken,
}: GeographicMapProps) {
  const neighborSet = useMemo(() => new Set(neighborTiles), [neighborTiles]);
  const highlightSet = useMemo(() => new Set(highlightTiles), [highlightTiles]);

  const styleFor = (tile: number) => {
    if (selectedTile === tile) {
      return {
        color: "#000",
        weight: 2.5,
        fillColor: "#111",
        fillOpacity: 0.35,
      };
    }
    if (highlightSet.has(tile)) {
      return {
        color: "#d97706",
        weight: 2,
        fillColor: "#fcd34d",
        fillOpacity: 0.35,
      };
    }
    if (neighborSet.has(tile)) {
      return {
        color: "#0284c7",
        weight: 1.5,
        fillColor: "#7dd3fc",
        fillOpacity: 0.3,
      };
    }
    return {
      color: "#334155",
      weight: 1,
      fillColor: "#94a3b8",
      fillOpacity: 0.18,
    };
  };

  return (
    <div className="relative h-full min-h-[280px] w-full overflow-hidden rounded-xl border-2 border-black">
      <MapContainer
        center={[32.0853, 34.7818]}
        zoom={12}
        className="h-full w-full"
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitOrFocus collection={collection} selectedTile={selectedTile} focusToken={focusToken} />
        {showLayer && collection && (
          <GeoJSON
            key={`layer-${selectedTile}-${neighborTiles.join(",")}-${highlightTiles.join(",")}`}
            data={collection}
            style={(feature) => {
              const tile = Number(feature?.properties?.tile);
              return styleFor(Number.isFinite(tile) ? tile : -1);
            }}
            onEachFeature={(feature, layer) => {
              const tile = Number(feature.properties?.tile);
              if (!Number.isFinite(tile)) return;
              layer.bindTooltip(String(tile), {
                permanent: true,
                direction: "center",
                className: "survey-tile-label",
              });
              layer.on("click", () => onSelectTile(tile));
            }}
          />
        )}
        {marker && (
          <>
            <Marker position={[marker.lat, marker.lng]} icon={defaultMarkerIcon} />
            {radiusMeters > 0 && (
              <Circle
                center={[marker.lat, marker.lng]}
                radius={radiusMeters}
                pathOptions={{ color: "#2563eb", fillColor: "#93c5fd", fillOpacity: 0.15 }}
              />
            )}
          </>
        )}
      </MapContainer>
    </div>
  );
}
