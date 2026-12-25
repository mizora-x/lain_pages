import type { Book, BookStatus } from "@/data/books";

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

export function stars(rating: number): string {
  return "★★★★★".slice(0, rating) + "☆☆☆☆☆".slice(0, 5 - rating);
}

export function bookLabel(book: Book): string {
  return `${book.title}${book.author ? ` — ${book.author}` : ""} / ${STATUS_LABEL[book.status]}`;
}

// Amazon image URLs carry their size in the name; ask for what is displayed
// instead of the ~1500px original. Other hosts pass through unchanged.
export function coverAt(url: string, size: number): string {
  return url.replace(/\._S[LXY]\d+_\.(?=\w+$)/, `._SL${size}_.`);
}

// Spines have room for the main title only: drop bracketed edition notes and
// anything after a dash or colon. The full title stays in the label and dialog.
export function spineTitle(title: string): string {
  const bare = title
    .replace(/\[[^\]]*\]|［[^］]*］|【[^】]*】|[(（][^)）]*[)）]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const cut = bare.search(/\s*[―—〜～~]|\s[-－]|[:：]\s/);
  const main = cut >= 6 ? bare.slice(0, cut) : bare;
  return main || title;
}

// Approximate advance width in em: full-width characters are 1, Latin about 0.58.
function textUnits(text: string): number {
  let units = 0;
  for (const char of text) units += char.charCodeAt(0) < 0x2000 ? 0.58 : 1;
  return units;
}

const SPINE_LINES = 2;
const MAX_FONT = 14;
const MIN_FONT = 11;

function fitSpineTitle(title: string, length: number) {
  const units = textUnits(title);
  if (units * MAX_FONT <= length) return { text: title, font: MAX_FONT, lines: 1 };
  // Wrapping never fills a line exactly, so leave a character and a half spare.
  const capacity = (font: number) => (length / font - 1.5) * SPINE_LINES;
  let font = MAX_FONT;
  while (font > MIN_FONT && units > capacity(font)) font -= 0.5;
  if (units <= capacity(font)) return { text: title, font, lines: SPINE_LINES };
  let text = "";
  for (const char of title) {
    if (textUnits(text + char) > capacity(font) - 1) break;
    text += char;
  }
  return { text: `${text.trimEnd()}…`, font, lines: SPINE_LINES };
}

export interface SpineDesign {
  background: string;
  foreground: string;
  width: number;
  height: number;
  title: string;
  font: number;
}

// Space the author block, seal and padding take from a spine's height.
const SPINE_FOOT = 100;

const MIN_SPINE_HEIGHT = 238;
export const MAX_SPINE_HEIGHT = 278;

export function designSpine(book: Book, scale: number, fixedHeight?: number): SpineDesign {
  const seed = book.title.length;
  const [background, foreground] = CLOTHS[(seed + book.id * 3) % CLOTHS.length];
  const height = Math.round(
    (fixedHeight ??
      MIN_SPINE_HEIGHT + ((seed * 7 + book.id * 13) % (MAX_SPINE_HEIGHT - MIN_SPINE_HEIGHT))) *
      scale,
  );
  const fitted = fitSpineTitle(spineTitle(book.title), height - SPINE_FOOT);
  const width = Math.round(fitted.font * 1.3 * fitted.lines) + 14 + ((seed + book.id) % 7);
  return { background, foreground, width, height, title: fitted.text, font: fitted.font };
}

const FACE_OUT_RATE = 0.2;

// Scrambles a book id into [0, 1) so face-out picks look scattered rather
// than arithmetic, while staying deterministic (same book, same result).
function hashUnit(id: number): number {
  let h = Math.imul(id ^ 0x9e3779b9, 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h ^= h >>> 16;
  return (h >>> 0) / 0xffffffff;
}

// No curated "featured" flag in the schema, so face a pseudo-random ~1-in-5
// covered books out, the same way a real shelf occasionally turns one forward.
export function isFaceOut(book: Book): boolean {
  return !!(book.coverUrl && hashUnit(book.id) < FACE_OUT_RATE);
}
