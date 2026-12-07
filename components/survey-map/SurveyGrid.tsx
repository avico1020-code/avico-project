"use client";

import { SURVEY_GRID_LAYOUT } from "@/lib/survey-map/surveyGridLayout";

type SurveyGridProps = {
  selectedTile: number | null;
  neighborTiles: number[];
  highlightTiles: number[];
  onSelect: (tile: number) => void;
};

export function SurveyGrid({
  selectedTile,
  neighborTiles,
  highlightTiles,
  onSelect,
}: SurveyGridProps) {
  const neighborSet = new Set(neighborTiles);
  const highlightSet = new Set(highlightTiles);

  return (
    <div
      className="w-full overflow-auto rounded-xl border-2 border-black bg-white p-2"
      dir="ltr"
      role="grid"
      aria-label="מפת ריבועי מדידה"
    >
      <div
        className="mx-auto grid gap-1"
        style={{
          gridTemplateColumns: `repeat(${SURVEY_GRID_LAYOUT[0]?.length ?? 12}, minmax(1.75rem, 1fr))`,
          maxWidth: "42rem",
        }}
      >
        {SURVEY_GRID_LAYOUT.flatMap((row, rowIndex) =>
          row.map((cell, colIndex) => {
            if (cell === null) {
              return (
                <div
                  key={`e-${rowIndex}-${colIndex}`}
                  className="aspect-square"
                  aria-hidden={true}
                />
              );
            }

            const isSelected = selectedTile === cell;
            const isNeighbor = neighborSet.has(cell);
            const isHighlight = highlightSet.has(cell);

            let className =
              "aspect-square rounded-md border text-[0.7rem] sm:text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-black/40 ";
            if (isSelected) {
              className += "border-black bg-black text-white";
            } else if (isHighlight) {
              className += "border-amber-500 bg-amber-200 text-black hover:bg-amber-300";
            } else if (isNeighbor) {
              className += "border-sky-400 bg-sky-200 text-black hover:bg-sky-300";
            } else {
              className += "border-black/30 bg-white text-black hover:bg-black/5";
            }

            return (
              <button
                key={cell}
                type="button"
                role="gridcell"
                aria-selected={isSelected}
                className={className}
                onClick={() => onSelect(cell)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(cell);
                  }
                }}
              >
                {cell}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
