import { HomeSidePanel } from "@/components/HomeSidePanel";
import { NotesPanel } from "@/components/NotesPanel";
import { OfficeContactsPanel } from "@/components/OfficeContactsPanel";
import { OpenTasksTicker } from "@/components/OpenTasksTicker";
import { TopBar } from "@/components/TopBar";

const cream = "#FFFDF7";

export default function Home() {
  return (
    <div className="min-h-screen p-8" style={{ backgroundColor: cream }}>
      <TopBar />

      {/* יישור: left-4 כמו כפתור אנשי קשר, right-4 כמו חלונית מחברת */}
      <div className="mt-3 mb-2 w-[calc(100%+2rem)] -mx-4">
        <OpenTasksTicker />
      </div>

      <main className="w-full pt-4 pr-[calc(2*min(30vw,380px)+3.5rem)] flex flex-col items-center" />

      <HomeSidePanel />
      <NotesPanel />
      <OfficeContactsPanel />
    </div>
  );
}
