import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

async function fonts() {
  const dir = join(process.cwd(), "assets");
  const [bold, medium] = await Promise.all([
    readFile(join(dir, "archivo-latin-800-normal.woff")),
    readFile(join(dir, "archivo-latin-500-normal.woff")),
  ]);
  return [
    { name: "Archivo", data: bold, weight: 800 as const, style: "normal" as const },
    { name: "Archivo", data: medium, weight: 500 as const, style: "normal" as const },
  ];
}

function Mark() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <div style={{ width: 44, height: 44, borderRadius: 7, background: "#c8f169", position: "relative", display: "flex" }}>
        <div style={{ position: "absolute", left: 14, top: 16, width: 16, height: 16, borderRadius: 8, background: "#1e3a2b" }} />
        <div style={{ position: "absolute", left: 27, top: 9, width: 9, height: 9, borderRadius: 5, background: "#1e3a2b" }} />
        <div style={{ position: "absolute", left: 8, top: 29, width: 7, height: 7, borderRadius: 4, background: "#1e3a2b" }} />
      </div>
      <span style={{ fontSize: 34, fontWeight: 800, color: "#ffffff" }}>Turnout</span>
    </div>
  );
}

export type DriveCard = {
  day: string; // "30"
  month: string; // "November"
  weekdayTime: string; // "Monday, 7:30 am"
  title: string;
  org: string;
  signedUp: number;
  squadSize: number;
  demo: boolean;
};

export async function driveImage(d: DriveCard) {
  const title = d.title.length > 60 ? d.title.slice(0, 57) + "..." : d.title;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#1e3a2b", fontFamily: "Archivo", color: "#ffffff" }}>
        <div style={{ width: 360, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 0 0 64px", borderRight: "2px solid rgba(255,255,255,0.14)" }}>
          <div style={{ fontSize: 210, fontWeight: 800, color: "#c8f169", lineHeight: 0.9, letterSpacing: -10 }}>{d.day}</div>
          <div style={{ fontSize: 40, fontWeight: 800, color: "#dbe7df", marginTop: 10 }}>{d.month}</div>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#b8c9be", marginTop: 8 }}>{d.weekdayTime}</div>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 64px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Mark />
            {d.demo && <span style={{ fontSize: 22, fontWeight: 800, color: "#12261c", background: "#c8f169", padding: "6px 14px", borderRadius: 6 }}>Demo</span>}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 28, fontWeight: 500, color: "#c8f169" }}>{d.org}</div>
            <div style={{ fontSize: title.length > 32 ? 58 : 70, fontWeight: 800, lineHeight: 1.05, marginTop: 10, letterSpacing: -1 }}>{title}</div>
          </div>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 500, color: "#dbe7df" }}>
            {d.signedUp > 0 ? `${d.signedUp} signed up. ` : ""}Join a squad of about {d.squadSize} from your area.
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await fonts() },
  );
}

export async function siteImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#1e3a2b", fontFamily: "Archivo", color: "#ffffff", padding: "64px 72px" }}>
        <Mark />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 104, fontWeight: 800, lineHeight: 0.98, letterSpacing: -3 }}>Turn sign-ups</div>
          <div style={{ fontSize: 104, fontWeight: 800, lineHeight: 0.98, letterSpacing: -3 }}>into show-ups.</div>
        </div>
        <div style={{ fontSize: 30, fontWeight: 500, color: "#dbe7df", maxWidth: 1060 }}>
          Small neighbourhood squads for volunteer drives. Free, no accounts.
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await fonts() },
  );
}
