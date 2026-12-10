import { existsSync, readFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { NextResponse } from "next/server";

function getLanIPv4(): string | null {
  const nets = networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

function readTunnelOrigin(): string | null {
  try {
    const filePath = join(process.cwd(), ".tunnel-url");
    if (!existsSync(filePath)) return null;
    const value = readFileSync(filePath, "utf8").trim().replace(/\/$/, "");
    if (!value.startsWith("http")) return null;
    return value;
  } catch {
    return null;
  }
}

function isPhoneReachableOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname;
    return host !== "localhost" && host !== "127.0.0.1" && host !== "::1";
  } catch {
    return false;
  }
}

/** מחזיר כתובת לפתיחה מהטלפון: מנהרה אם קיימת, אחרת LAN (לא localhost) */
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available" }, { status: 404 });
  }

  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  // localhost ב-.env לא עוזר לטלפון — מדלגים ומעדיפים מנהרה/LAN
  if (configured && isPhoneReachableOrigin(configured)) {
    return NextResponse.json({
      origin: configured,
      source: "env",
    });
  }

  const tunnel = readTunnelOrigin();
  if (tunnel && isPhoneReachableOrigin(tunnel)) {
    return NextResponse.json({
      origin: tunnel,
      source: "tunnel",
    });
  }

  const ip = getLanIPv4();
  if (!ip) {
    return NextResponse.json({ error: "No LAN IP found" }, { status: 404 });
  }

  const port = process.env.PORT ?? "3000";
  return NextResponse.json({
    ip,
    port,
    origin: `http://${ip}:${port}`,
    source: "lan",
  });
}
