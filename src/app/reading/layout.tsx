import { Zen_Kaku_Gothic_New, Zen_Old_Mincho } from "next/font/google";
import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/metadata";
import "./reading.css";
import "./study.css";

// Preloading would put one <link> per Japanese glyph chunk (600 in total) ahead of the
// OGP tags in <head>. The browser fetches just the chunks it needs through unicode-range.
const zenOldMincho = Zen_Old_Mincho({
  subsets: ["latin"],
  variable: "--font-zen-old-mincho",
  weight: ["400", "500", "700", "900"],
  preload: false,
});

const zenKaku = Zen_Kaku_Gothic_New({
  subsets: ["latin"],
  variable: "--font-zen-kaku",
  weight: ["400", "500", "700"],
  preload: false,
});

export const metadata = pageMetadata({
  title: "読書記録",
  description: "mizoraの読書記録。",
  path: "/reading/",
});

export default function ReadingLayout({ children }: { children: ReactNode }) {
  return <div className={`${zenOldMincho.variable} ${zenKaku.variable}`}>{children}</div>;
}
