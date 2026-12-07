const PRESETS = [0, 50, 100, 200, 500] as const;

type RadiusSelectorProps = {
  radiusMeters: number;
  onChange: (meters: number) => void;
  disabled?: boolean;
};

export function RadiusSelector({ radiusMeters, onChange, disabled }: RadiusSelectorProps) {
  const isCustom = !PRESETS.includes(radiusMeters as (typeof PRESETS)[number]);

  return (
    <div className="flex flex-col gap-2" dir="rtl">
      <p className="text-xs font-medium text-black/70">רדיוס חיפוש מפות</p>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((m) => (
          <button
            key={m}
            type="button"
            disabled={disabled}
            onClick={() => onChange(m)}
            className={`rounded-xl border-2 border-black px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${
              radiusMeters === m ? "bg-black text-white" : "bg-transparent text-black hover:bg-black/5"
            }`}
          >
            {m === 0 ? "נקודה בלבד" : `${m} מ׳`}
          </button>
        ))}
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(isCustom ? radiusMeters : 150)}
          className={`rounded-xl border-2 border-black px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${
            isCustom ? "bg-black text-white" : "bg-transparent text-black hover:bg-black/5"
          }`}
        >
          מותאם
        </button>
      </div>
      {isCustom && (
        <label className="flex flex-row items-center gap-2 text-xs text-black">
          <span>מטרים:</span>
          <input
            type="number"
            min={1}
            max={2000}
            value={radiusMeters}
            disabled={disabled}
            onChange={(e) => onChange(Math.max(1, Number(e.target.value) || 1))}
            className="w-24 rounded-lg border border-black/30 bg-white px-2 py-1"
          />
        </label>
      )}
    </div>
  );
}
