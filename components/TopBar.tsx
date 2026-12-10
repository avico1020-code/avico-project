import { getTodayFormatted } from "@/lib/utils";

const cream = "#FFFDF7";

export function TopBar() {
  const today = getTodayFormatted();

  return (
    <header
      className="w-full flex justify-center items-center gap-2 md:gap-4 pt-2 pb-2 px-2 md:pt-4 md:pb-4 md:px-4"
      style={{ backgroundColor: cream }}
    >
      <div className="flex flex-row flex-wrap items-center justify-center gap-2 md:gap-4 pe-16 md:pe-0">
        <span className="text-black font-bold text-base md:text-xl shrink-0">{today}</span>
        <h1 className="text-2xl md:text-4xl font-bold text-black shrink-0">Dashboard</h1>
      </div>
    </header>
  );
}
