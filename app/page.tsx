import { HomeSidePanel } from "@/components/HomeSidePanel";
import { NotesPanel } from "@/components/NotesPanel";
import { OfficeContactsPanel } from "@/components/OfficeContactsPanel";
import { OpenTasksTicker } from "@/components/OpenTasksTicker";
import { TopBar } from "@/components/TopBar";

const cream = "#FFFDF7";

export default function Home() {
  return (
    <div className="min-h-screen p-3 md:p-8" style={{ backgroundColor: cream }}>
      <TopBar />

      {/* סרגל משימות פתוחות – למחשב בלבד */}
      <div className="mt-3 mb-2 hidden w-[calc(100%+2rem)] -mx-4 md:block">
        <OpenTasksTicker />
      </div>

      <main className="hidden w-full pt-4 pr-[calc(2*min(30vw,380px)+3.5rem)] flex-col items-center md:flex" />

      {/* במובייל: מחברת בלבד להוספת משימות בפגישות */}
      <HomeSidePanel />
      <div className="hidden md:contents">
        <NotesPanel />
        <OfficeContactsPanel />
      </div>
    </div>
  );
}
