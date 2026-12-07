"use client";

type SurveySearchProps = {
  value: string;
  onChange: (value: string) => void;
  onSearch: () => void;
  onClear: () => void;
  loading?: boolean;
  error?: string | null;
};

export function SurveySearch({
  value,
  onChange,
  onSearch,
  onClear,
  loading,
  error,
}: SurveySearchProps) {
  return (
    <div className="flex flex-col gap-1" dir="rtl">
      <div className="flex flex-row gap-2 items-stretch">
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onSearch();
            }
          }}
          placeholder="מספר ריבוע, כתובת או אתר (למשל אבן גבירול 69)"
          className="flex-1 rounded-2xl border-2 border-black bg-white px-3 py-2 text-sm text-black"
          aria-label="חיפוש במפת גושים"
          disabled={loading}
        />
        <button
          type="button"
          onClick={onSearch}
          disabled={loading || !value.trim()}
          className="rounded-2xl border-2 border-black bg-black text-white text-sm font-medium px-4 py-2 hover:bg-black/90 disabled:opacity-50"
        >
          {loading ? "מחפש..." : "חיפוש"}
        </button>
        <button
          type="button"
          onClick={onClear}
          disabled={loading}
          className="rounded-2xl border-2 border-black bg-transparent text-black text-sm font-medium px-3 py-2 hover:bg-black/5 disabled:opacity-50"
        >
          ניקוי
        </button>
      </div>
      {error ? <p className="text-xs text-red-700">{error}</p> : null}
    </div>
  );
}
