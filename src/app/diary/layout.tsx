import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "写真日記",
  description: "コルクボードに貼った写真日記。",
  path: "/diary/",
});

export default function DiaryLayout({ children }: { children: ReactNode }) {
  return children;
}
