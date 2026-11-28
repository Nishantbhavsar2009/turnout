import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/standard.css";
import "@fontsource/caveat/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Turnout: turn sign-ups into show-ups", template: "%s | Turnout" },
  description: "Turnout puts volunteers into small squads with a mission, a role and a meeting point, so more of the people who sign up actually show up.",
  referrer: "no-referrer",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://turnout-taupe.vercel.app"),
  openGraph: { siteName: "Turnout", type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#1e3a2b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
