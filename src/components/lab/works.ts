/** The past designs shown in the lab, in the order they were made. */
export const WORKS = [
  { id: "text-delta", name: "TextDelta", date: "2025年5月", paper: "#f9fafb" },
  { id: "void", name: "VOID", date: "2025年12月", paper: "#000000" },
  { id: "letters", name: "文字と物理", date: "2026年5月", paper: "#000000" },
  { id: "tropical", name: "トロピカル", date: "2026年9月", paper: "#f6f2e7" },
  { id: "daybreak", name: "Daybreak Switch", date: "2026年11月", paper: "#1b1a38" },
  { id: "thaw", name: "Thaw Switch", date: "2026年11月", paper: "#162232" },
] as const;

export type Work = (typeof WORKS)[number];
export type WorkId = Work["id"];

export const workPath = (id: WorkId) => `/lab/${id}/`;
