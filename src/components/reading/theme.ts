import type { Book, BookStatus } from "@/data/books";
import type { CoverPalette } from "./coverPalette";

export const SERIF = "var(--font-zen-old-mincho), serif";
export const SANS = "var(--font-zen-kaku), sans-serif";

export const STATUS_LABEL: Record<BookStatus, string> = {
  to_read: "積読",
  reading: "読書中",
  done: "読了",
};

const CLOTHS: [string, string][] = [
  ["#7d2f2a", "#f0dcc0"],
  ["#2f4a5c", "#e8dcc4"],
  ["#3f5340", "#eee2c8"],
  ["#6a4a2a", "#f2e4cc"],
  ["#4a3a5c", "#e6dcc8"],
  ["#8a5a2a", "#fbeed6"],
  ["#2f2f36", "#ddd0bc"],
  ["#9a6b3a", "#2a1c12"],
  ["#5c2f42", "#f0d8c8"],
  ["#38534f", "#e8ddc6"],
];

/** Binding colours for books whose cover cannot be read. */
export function clothFor(book: Book): CoverPalette {
  const [background, foreground] = CLOTHS[(book.title.length + book.id * 3) % CLOTHS.length];
  return { background, foreground };
}

export function stars(n: number | null): string {
  const r = n ?? 0;
  return "★★★★★".slice(0, r) + "☆☆☆☆☆".slice(0, 5 - r);
}

// Amazon image URLs carry their size in the name; ask for what is displayed
// instead of the ~1500px original. Covers the admin page finds by ASIN also carry
// "SCRM_", without which Amazon returns a thumbnail. Other hosts pass through unchanged.
export function coverAt(url: string, size: number): string {
  return url.replace(/\._(SCRM_)?S[LXY]\d+_\.(?=\w+$)/, `._$1SL${size}_.`);
}

// Spines have room for the main title only: drop bracketed edition notes and
// anything after a dash or colon. The full title stays in the details.
export function spineTitle(title: string): string {
  const bare = title
    .replace(/\[[^\]]*\]|［[^］]*］|【[^】]*】|[(（][^)）]*[)）]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const cut = bare.search(/\s*[―—〜～~]|\s[-－]|[:：]\s/);
  const main = cut >= 6 ? bare.slice(0, cut) : bare;
  return main || title;
}
