/** בניית שם קובץ מדידה מתבנית סטנדרטית */
export function filenameForTile(tile: number, ext = "dwg"): string {
  return `827-${tile}.${ext}`;
}

/** חילוץ מספר ריבוע ממחרוזת חיפוש */
export function parseTileNumberFromQuery(raw: string): number | null {
  const q = raw.trim();
  if (!q) return null;

  const patterns = [
    /^ריבוע\s*(\d{1,2})$/i,
    /^827[-\s]?(\d{1,2})(?:\.(?:dwg|dxf))?$/i,
    /^(\d{1,2})$/,
  ];

  for (const re of patterns) {
    const m = q.match(re);
    if (m) {
      const n = Number(m[1]);
      if (n >= 1 && n <= 76) return n;
    }
  }

  // ניסיון אחרון: מספר בודד בתוך הטקסט אם זו מחרוזת קצרה
  const any = q.match(/(?:^|\D)(\d{1,2})(?:\D|$)/);
  if (any && q.length <= 16) {
    const n = Number(any[1]);
    if (n >= 1 && n <= 76) return n;
  }

  return null;
}

export function joinSurveyFilePath(basePath: string | undefined, filename: string): string | null {
  const base = basePath?.trim();
  if (!base) return null;
  const normalized = base.replace(/[/\\]+$/, "");
  const sep = normalized.includes("/") && !normalized.includes("\\") ? "/" : "\\";
  return `${normalized}${sep}${filename}`;
}
