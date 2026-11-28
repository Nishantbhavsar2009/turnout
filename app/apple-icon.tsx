import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#1e3a2b", display: "flex", position: "relative" }}>
        <div style={{ position: "absolute", left: 51, top: 67, width: 62, height: 62, borderRadius: 31, background: "#c8f169" }} />
        <div style={{ position: "absolute", left: 109, top: 37, width: 34, height: 34, borderRadius: 17, background: "#c8f169" }} />
        <div style={{ position: "absolute", left: 30, top: 131, width: 25, height: 25, borderRadius: 13, background: "#c8f169" }} />
      </div>
    ),
    size,
  );
}
