import { getTodayFormatted } from "@/lib/utils";

const cream = "#FFFDF7";

export function TopBar() {
  const today = getTodayFormatted();

  return (
    <header
      className="w-full flex justify-center items-center gap-4 pt-4 pb-4 px-4"
      style={{ backgroundColor: cream }}
    >
      <div className="flex flex-row flex-wrap items-center justify-center gap-4">
        <span className="text-black font-bold text-xl shrink-0">{today}</span>
        <h1 className="text-4xl font-bold text-black shrink-0">Dashboard</h1>
      </div>
    </header>
  );
}
