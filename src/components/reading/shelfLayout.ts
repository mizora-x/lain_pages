import type { Book } from "@/data/books";
import { designSpine, isFaceOut, type SpineDesign } from "./theme";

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
const FACE_GAP = 12;
const GROUP_GAP = 26;
const DEFAULT_ASPECT = 0.7;
const LEAN_DEGREES = 6;
const LEAN_MIN_SPACE = 44;
const COMPACT_BUDGET = 560;

const aspectOf = (book: Book, aspects: Aspects) =>
  Math.min(1.05, Math.max(0.5, aspects[book.id] ?? DEFAULT_ASPECT));

// Books being read get their own shelf, covers forward, split into as few rows
// as keep the covers a readable size.
function layoutReading(books: Book[], budget: number, aspects: Aspects): ShelfRow[] {
  const [min, max] = budget < COMPACT_BUDGET ? [128, 170] : [176, 236];
  const chunk = (rowCount: number) => {
    const size = Math.ceil(books.length / rowCount);
    return Array.from({ length: Math.ceil(books.length / size) }, (_, i) =>
      books.slice(i * size, (i + 1) * size),
    );
  };
  const fitHeight = (row: Book[]) =>
    (budget - FACE_GAP * (row.length - 1)) /
    row.reduce((sum, book) => sum + aspectOf(book, aspects), 0);

  let rows = chunk(1);
  for (let count = 2; count <= books.length; count++) {
    if (Math.min(...rows.map(fitHeight)) >= min) break;
    rows = chunk(count);
  }
  const height = Math.floor(Math.min(max, ...rows.map(fitHeight)));
  return rows.map((row, rowIndex) => {
    const items = row.map((book, i): ShelfItem => {
      const width = Math.floor(height * aspectOf(book, aspects));
      return { type: "face", book, width, height, marginLeft: i ? FACE_GAP : 0 };
    });
    return {
      items,
      height,
      width: items.reduce((sum, item) => sum + item.width + item.marginLeft, 0),
      plates: rowIndex === 0 ? [{ label: "読書中", count: books.length, left: 0 }] : [],
    };
  });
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
  const scale = budget < COMPACT_BUDGET ? 0.88 : 1;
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
        row = { items: [], plates: [], height: 0, width: 0 };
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
      row.height = Math.max(row.height, spine.height);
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
