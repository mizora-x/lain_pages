import type { Metadata } from "next";

export const SITE_URL = "https://mizora.dev";

// Next replaces `openGraph` wholesale instead of merging it with the parent's,
// so every page needs the full set. Images come from each route's opengraph-image.jpg.
export function pageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: path,
      siteName: "mizora",
      locale: "ja_JP",
      type: "website",
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
