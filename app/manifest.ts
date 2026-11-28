import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Turnout",
    short_name: "Turnout",
    description: "Turn sign-ups into show-ups.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f4ee",
    theme_color: "#1e3a2b",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }, { src: "/apple-icon", sizes: "180x180", type: "image/png" }],
  };
}
