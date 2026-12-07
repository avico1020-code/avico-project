const cream = "#FFFDF7";

export function SurveyMapLegend({
  total,
  verified,
  updatedLabel,
}: {
  total: number;
  verified: number;
  updatedLabel?: string;
}) {
  return (
    <div
      className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-black/20 px-3 py-2 text-xs text-black/80"
      style={{ backgroundColor: cream }}
      dir="rtl"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-black/30 bg-white" aria-hidden={true} />
          רגיל
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-black bg-black" aria-hidden={true} />
          נבחר
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="size-3 rounded-sm border border-sky-400 bg-sky-200"
            aria-hidden={true}
          />
          סמוך
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="size-3 rounded-sm border border-amber-500 bg-amber-200"
            aria-hidden={true}
          />
          תוצאת חיפוש
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span>
          סה״כ ריבועים: <strong>{total}</strong>
        </span>
        <span>
          מאומתים: <strong>{verified}</strong>/{total}
        </span>
        {updatedLabel ? <span>עדכון: {updatedLabel}</span> : null}
      </div>
    </div>
  );
}
