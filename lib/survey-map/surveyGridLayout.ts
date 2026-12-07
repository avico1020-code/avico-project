/**
 * פריסת גריד מפות המדידה – מלמעלה למטה, משמאל לימין.
 * חייב להישאר LTR גם כשהממשק בעברית/RTL.
 * null = תא ריק.
 */
export const SURVEY_GRID_LAYOUT: (number | null)[][] = [
  [null, null, null, null, null, 75, 76, null, null, null, null, null],
  [null, null, null, null, null, 74, 73, null, null, null, null, null],
  [null, null, null, null, 66, 67, 68, 69, 70, 71, 72, null],
  [null, null, null, null, 65, 64, 63, 62, 61, 60, 59, 58],
  [null, null, null, null, 50, 51, 52, 53, 54, 55, 56, 57],
  [null, null, null, 49, 48, 47, 46, 45, 44, null, null, null],
  [null, null, null, 39, 40, 41, 42, 43, null, null, null, null],
  [null, null, null, 38, 37, 36, 35, null, null, null, null, null],
  [null, null, 30, 31, 32, 33, 34, null, null, null, null, null],
  [null, null, 29, 28, 27, 26, 25, 24, null, null, null, null],
  [null, 17, 18, 19, 20, 21, 22, 23, null, null, null, null],
  [null, 16, 15, 14, 13, 12, 11, 10, null, null, null, null],
  [2, 3, 4, 5, 6, 7, 8, 9, null, null, null, null],
  [null, 1, null, null, null, null, null, null, null, null, null, null],
];

export const SURVEY_GRID_ROWS = SURVEY_GRID_LAYOUT.length;
export const SURVEY_GRID_COLS = SURVEY_GRID_LAYOUT[0]?.length ?? 0;

/** שכנים לפי מיקום בגריד (למעלה/מטה/ימין/שמאל) */
export function getGridNeighbors(tile: number): number[] {
  let row = -1;
  let col = -1;
  for (let r = 0; r < SURVEY_GRID_LAYOUT.length; r++) {
    const c = SURVEY_GRID_LAYOUT[r].indexOf(tile);
    if (c >= 0) {
      row = r;
      col = c;
      break;
    }
  }
  if (row < 0) return [];

  const deltas = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const;
  const out: number[] = [];
  for (const [dr, dc] of deltas) {
    const rr = row + dr;
    const cc = col + dc;
    const value = SURVEY_GRID_LAYOUT[rr]?.[cc];
    if (typeof value === "number") out.push(value);
  }
  return out;
}
