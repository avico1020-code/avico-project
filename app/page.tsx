import { HomeSidePanel } from "@/components/HomeSidePanel";
import { NotesPanel } from "@/components/NotesPanel";
import { OfficeContactsPanel } from "@/components/OfficeContactsPanel";
import { TopBar } from "@/components/TopBar";

const cream = "#FFFDF7";

export default function Home() {
  return (
    <div className="min-h-screen p-8" style={{ backgroundColor: cream }}>
      <TopBar />

      <main className="w-full pt-8 pr-[calc(2*min(30vw,380px)+3.5rem)] flex flex-col items-center" />

      <HomeSidePanel />
      <NotesPanel />
      <OfficeContactsPanel />
    </div>
  );
}
