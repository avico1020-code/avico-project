import type { Metadata } from "next";
import "./globals.css";
import ProfileButton from "@/components/ProfileButton";
import { Providers } from "@/components/providers/providers";

export const metadata: Metadata = {
  title: "Hebrew RTL App",
  description: "Hebrew RTL Next.js Template",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover" as const,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl" style={{ backgroundColor: "#FFFDF7" }}>
      <body className="antialiased" style={{ backgroundColor: "#FFFDF7", minHeight: "100vh" }}>
        <Providers>
          <ProfileButton />
          {children}
        </Providers>
      </body>
    </html>
  );
}
