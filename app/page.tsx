import { HomeSidePanel } from "@/components/HomeSidePanel";
import { OfficeContactsPanel } from "@/components/OfficeContactsPanel";
import { TopBar } from "@/components/TopBar";

const cream = "#FFFDF7";

export default function Home() {
  return (
    <div className="min-h-screen p-8" style={{ backgroundColor: cream }}>
      <TopBar />

      <main className="w-full pt-8 pr-[calc(min(30vw,380px)+2rem)] flex flex-col items-center" />

      <HomeSidePanel />
      <OfficeContactsPanel />
    </div>
  );
}
