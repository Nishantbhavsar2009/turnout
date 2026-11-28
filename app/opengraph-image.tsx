import { siteImage, OG_SIZE } from "@/lib/server/og";

export const alt = "Turnout: turn sign-ups into show-ups";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return siteImage();
}
