import type { Book } from "@/data/books";
import { designSpine, isFaceOut, MAX_SPINE_HEIGHT, type SpineDesign } from "./theme";

export type Aspects = Record<number, number>;

interface Slot {
  book: Book;
  width: number;
  height: number;
  marginLeft: number;
}
export type ShelfItem =
  | (Slot & { type: "face" })
  | (Slot & { type: "spine"; spine: SpineDesign; lean: number });

export interface ShelfPlate {
  label: string;
  count: number;
  left: number;
}

export interface ShelfRow {
  items: ShelfItem[];
  plates: ShelfPlate[];
  height: number;
  width: number;
}

const GAP = 3;
const READING_GAP = 6;
const READING_HEIGHT = 258;
const GROUP_GAP = 26;
const DEFAULT_ASPECT = 0.7;
const LEAN_DEGREES = 6;
const LEAN_MIN_SPACE = 44;
const COMPACT_BUDGET = 560;

const aspectOf = (book: Book, aspects: Aspects) =>
  Math.min(1.05, Math.max(0.5, aspects[book.id] ?? DEFAULT_ASPECT));

const scaleFor = (budget: number) => (budget < COMPACT_BUDGET ? 0.88 : 1);
// Every shelf is as tall as the tallest possible book, so the boards sit evenly.
const rowHeight = (budget: number) => Math.round(MAX_SPINE_HEIGHT * scaleFor(budget));

// Turns as many books as fit cover-forward, from the left; the rest stay
// spine-out. Null when not even one cover fits next to the other spines.
function fitReadingRow(books: Book[], budget: number, aspects: Aspects): ShelfRow | null {
  const items: ShelfItem[] = books.map((book, i) => {
    const spine = designSpine(book, scaleFor(budget), READING_HEIGHT);
    const marginLeft = i ? READING_GAP : 0;
    const { width, height } = spine;
    return { type: "spine", book, spine, width, height, marginLeft, lean: 0 };
  });
  let width = items.reduce((sum, item) => sum + item.width + item.marginLeft, 0);
  let faces = 0;
  for (const [i, { book, height, width: spineWidth, marginLeft }] of items.entries()) {
    const faceWidth = Math.round(height * aspectOf(book, aspects));
    if (width - spineWidth + faceWidth > budget) break;
    width += faceWidth - spineWidth;
    items[i] = { type: "face", book, width: faceWidth, height, marginLeft };
    faces++;
  }
  return faces ? { items, plates: [], height: rowHeight(budget), width } : null;
}

// Books being read get their own shelf at the same scale as the ones below,
// split evenly into as few rows as leave every row at least one cover.
function layoutReading(books: Book[], budget: number, aspects: Aspects): ShelfRow[] {
  for (let count = 1; count <= books.length; count++) {
    const size = Math.ceil(books.length / count);
    const rows: ShelfRow[] = [];
    for (let i = 0; i < books.length; i += size) {
      const row = fitReadingRow(books.slice(i, i + size), budget, aspects);
      if (!row) break;
      rows.push(row);
    }
    if (rows.length === Math.ceil(books.length / size)) {
      rows[0].plates.push({ label: "読書中", count: books.length, left: 0 });
      return rows;
    }
  }
  return [];
}

function groupByCategory(books: Book[]): Map<string, Book[]> {
  const groups = new Map<string, Book[]>();
  for (const book of books) {
    const key = book.category || "未分類";
    const group = groups.get(key);
    if (group) group.push(book);
    else groups.set(key, [book]);
  }
  return groups;
}

// Tilt the last spine of a row onto its neighbour when there is room for it.
function leanLast(row: ShelfRow, budget: number) {
  const last = row.items.at(-1);
  const neighbour = row.items.at(-2);
  if (last?.type !== "spine" || !neighbour || last.marginLeft !== GAP) return;
  if (budget - row.width < LEAN_MIN_SPACE) return;
  const shift = Math.round(
    Math.min(last.height, neighbour.height) * Math.tan((LEAN_DEGREES * Math.PI) / 180),
  );
  last.lean = LEAN_DEGREES;
  last.marginLeft += shift;
  row.width += shift;
}

function layoutCategories(books: Book[], budget: number, aspects: Aspects): ShelfRow[] {
  const scale = scaleFor(budget);
  const rows: ShelfRow[] = [];
  let row: ShelfRow | undefined;

  for (const [label, group] of groupByCategory(books)) {
    group.forEach((book, i) => {
      const spine = designSpine(book, scale);
      const faceWidth = Math.round(spine.height * aspectOf(book, aspects));
      const gap = !row ? 0 : i === 0 ? GROUP_GAP : GAP;
      const remaining = row ? budget - row.width - gap : 0;
      // A cover that would leave a hole at the end of the row goes in spine-out.
      const faceOut = isFaceOut(book) && (remaining >= faceWidth || remaining < spine.width);
      const width = faceOut ? Math.min(faceWidth, budget) : spine.width;
      if (!row || remaining < width) {
        row = { items: [], plates: [], height: rowHeight(budget), width: 0 };
        rows.push(row);
      }
      const marginLeft = row.items.length ? gap : 0;
      if (i === 0) row.plates.push({ label, count: group.length, left: row.width + marginLeft });
      row.items.push(
        faceOut
          ? { type: "face", book, width, height: spine.height, marginLeft }
          : { type: "spine", book, width, height: spine.height, marginLeft, spine, lean: 0 },
      );
      row.width += marginLeft + width;
    });
  }
  for (const each of rows) leanLast(each, budget);
  return rows;
}

export function layoutShelf(books: Book[], budget: number, aspects: Aspects): ShelfRow[] {
  const reading = books.filter((book) => book.status === "reading");
  const rest = books.filter((book) => book.status !== "reading");
  return [
    ...(reading.length ? layoutReading(reading, budget, aspects) : []),
    ...layoutCategories(rest, budget, aspects),
  ];
}
