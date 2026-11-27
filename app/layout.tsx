import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Turnout: turn sign-ups into show-ups", template: "%s | Turnout" },
  description: "Turnout puts volunteers into small squads with a mission, a role and a meeting point, so more of the people who sign up actually show up.",
  referrer: "no-referrer",
};
export const viewport: Viewport = { themeColor: "#1e3a2b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
