import * as THREE from "three";
import { type BookModel, hash } from "./bookModel";

// The bookcase, in metres. It grows to the left, one bay at a time, when the
// collection no longer fits.
export const BOARD = 0.024;
export const CASE = { right: 0.5, bay: 0.699, depth: 0.3, base: 0.09, rows: 5, pitch: 0.39 };
export const DESK_TOP = 0.744;
const MIN_BAYS = 3;
const MAX_BAYS = 12;
const DESK_BOOKS = 10;
const PILE_HEIGHT = 0.28;

export type PropName = "globe" | "camera" | "radio" | "clock" | "vase" | "box" | "jar";
const PROPS: { name: PropName; width: number; row: number; bay: number }[] = [
  { name: "globe", width: 0.17, row: 4, bay: 0 },
  { name: "camera", width: 0.15, row: 4, bay: 2 },
  { name: "radio", width: 0.23, row: 3, bay: 2 },
  { name: "clock", width: 0.12, row: 2, bay: 1 },
  { name: "vase", width: 0.11, row: 1, bay: 0 },
  { name: "box", width: 0.24, row: 0, bay: 0 },
  { name: "box", width: 0.24, row: 0, bay: 1 },
  { name: "jar", width: 0.1, row: 0, bay: 2 },
];

export interface Spot {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
}
export interface Prop {
  name: PropName;
  x: number;
  y: number;
  z: number;
}
export interface Arrangement {
  bays: number;
  spots: Map<BookModel, Spot>;
  props: Prop[];
}

/** What stands in a bay: finished books upright, unread ones piled up, or a cover. */
type Unit =
  | { kind: "upright" | "pile" | "face"; books: BookModel[]; width: number; order: number }
  | { kind: "prop"; name: PropName; width: number; order: number };

function chunk(books: BookModel[], sizeAt: (i: number) => number): BookModel[][] {
  const groups: BookModel[][] = [];
  for (let i = 0; i < books.length; ) {
    const size = sizeAt(groups.length);
    // Do not leave a single straggler behind.
    const take = books.length - i - size === 1 ? size + 1 : size;
    groups.push(books.slice(i, i + take));
    i += take;
  }
  return groups;
}

/** Splits a pile that would hit the board above it. */
function splitTall(pile: BookModel[]): BookModel[][] {
  const height = pile.reduce((sum, book) => sum + book.t, 0);
  if (height <= PILE_HEIGHT || pile.length < 2) return [pile];
  const half = Math.ceil(pile.length / 2);
  return [...splitTall(pile.slice(0, half)), ...splitTall(pile.slice(half))];
}

function makeUnits(models: BookModel[], overflow: BookModel[]): Unit[] {
  const done = models.filter(({ book }) => book.status === "done");
  const unread = models.filter(({ book }) => book.status === "to_read");
  // Show a few covers. Ids decide which, so adding a book does not reshuffle them.
  const isFace = ({ book }: BookModel) => book.coverUrl !== null && hash(book.id, 21) < 0.17;
  const faces = unread.filter(isFace);
  const piled = [...unread.filter((model) => !isFace(model)), ...overflow];
  const units: Unit[] = [];
  chunk(done, (i) => 7 + (i % 3)).forEach((books, i) => {
    const width = books.reduce((sum, book) => sum + book.t + 0.0012, 0);
    units.push({ kind: "upright", books, width, order: hash(i, 31) * 0.7 });
  });
  chunk(piled, (i) => [4, 3, 5, 3][i % 4])
    .flatMap(splitTall)
    .forEach((group, i) => {
      const books = group.sort((a, b) => b.h - a.h);
      units.push({ kind: "pile", books, width: books[0].h, order: hash(i, 32) });
    });
  for (const model of faces) {
    units.push({ kind: "face", books: [model], width: model.d, order: hash(model.book.id, 33) });
  }
  // Upright rows go first, so that they spread over the whole case.
  const rank = (unit: Unit) => (unit.kind === "upright" ? 1 : 0);
  return units.sort((a, b) => rank(b) - rank(a) || b.width - a.width);
}

/**
 * Puts each unit, in order, into the bay with the most room left. Returns
 * null if something does not fit, or leaves it out when the case cannot grow.
 */
function pack(units: Unit[], bays: number): Unit[][] | null {
  const room = CASE.bay - BOARD - 0.028;
  const cells: { units: Unit[]; free: number; tie: number }[] = Array.from(
    { length: bays * CASE.rows },
    (_, i) => ({ units: [], free: room, tie: hash(i, 41) }),
  );
  for (const { name, width, row, bay } of PROPS) {
    // Props keep their place at the right-hand end, where the camera starts.
    const cell = cells[row * bays + bay + bays - MIN_BAYS];
    cell.units.push({ kind: "prop", name, width, order: name === "globe" ? -1 : hash(width, row) });
    cell.free -= width;
  }
  for (const unit of units) {
    const cell = cells.reduce((best, each) =>
      each.free - best.free > 1e-6 ||
      (Math.abs(each.free - best.free) <= 1e-6 && each.tie < best.tie)
        ? each
        : best,
    );
    if (cell.free < unit.width + 0.012 * cell.units.length) {
      if (bays < MAX_BAYS) return null;
      continue;
    }
    cell.units.push(unit);
    cell.free -= unit.width;
  }
  return cells.map((cell) => cell.units.sort((a, b) => a.order - b.order));
}

const euler = (x: number, y: number, z: number) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
const LYING = euler(0, 0, Math.PI / 2);
const COVER_OUT = euler(-0.17, 0, 0).multiply(euler(0, -Math.PI / 2, 0));

export function arrange(models: BookModel[]): Arrangement {
  const shuffled = [...models].sort((a, b) => hash(a.book.id, 77) - hash(b.book.id, 77));
  const reading = shuffled
    .filter(({ book }) => book.status === "reading")
    .sort((a, b) => b.h * b.d - a.h * a.d);
  const onDesk = reading.slice(0, DESK_BOOKS);
  const units = makeUnits(shuffled, reading.slice(DESK_BOOKS));
  let bays = MIN_BAYS;
  let cells = pack(units, bays);
  while (!cells) cells = pack(units, ++bays);

  const spots = new Map<BookModel, Spot>();
  const props: Prop[] = [];
  const left = CASE.right - BOARD - bays * CASE.bay;
  const front = CASE.depth - 0.028;
  const lay = (model: BookModel, x: number, y: number, z: number, turn: number) => {
    spots.set(model, {
      position: new THREE.Vector3(x, y + model.t / 2, z),
      quaternion: euler(0, turn, 0).multiply(LYING),
    });
    return y + model.t;
  };

  cells.forEach((cell, i) => {
    const row = Math.floor(i / bays);
    const floor = CASE.base + row * CASE.pitch + BOARD;
    const room = CASE.bay - BOARD - 0.028;
    const used = cell.reduce((sum, unit) => sum + unit.width, 0);
    const gap = Math.max(0.004, (room - used) / Math.max(1, cell.length));
    let x = left + (i % bays) * CASE.bay + BOARD + 0.014 + gap * 0.3;
    for (const unit of cell) {
      const middle = x + unit.width / 2;
      if (unit.kind === "prop") {
        props.push({ name: unit.name, x: middle, y: floor, z: CASE.depth * 0.52 });
      } else if (unit.kind === "upright") {
        let at = x;
        unit.books.forEach((model, k) => {
          // The last one leans on its neighbours if there is space for it.
          const lean = k > 0 && k === unit.books.length - 1 && gap > 0.05 ? 0.13 : 0;
          spots.set(model, {
            position: new THREE.Vector3(
              at + model.t / 2 + (lean ? (lean * model.h) / 2 + 0.004 : 0),
              floor + model.h / 2 + 0.001,
              front - model.d / 2 - hash(model.book.id, 8) * 0.008,
            ),
            quaternion: euler(0, 0, lean),
          });
          at += model.t + 0.0012;
        });
      } else if (unit.kind === "pile") {
        let y = floor;
        for (const model of unit.books) {
          const { id } = model.book;
          const z = front - model.d / 2 - hash(id, 4) * 0.012;
          y = lay(model, middle + (hash(id, 3) - 0.5) * 0.014, y, z, (hash(id, 6) - 0.5) * 0.07);
        }
      } else {
        const [model] = unit.books;
        spots.set(model, {
          position: new THREE.Vector3(middle, floor + model.h / 2 + 0.002, CASE.depth * 0.5),
          quaternion: COVER_OUT.clone(),
        });
      }
      x += unit.width + gap;
    }
  });
  let y = DESK_TOP;
  for (const model of onDesk) {
    const { id } = model.book;
    y = lay(model, 1.26 + (hash(id, 3) - 0.5) * 0.02, y, 0.36, 0.16 + (hash(id, 6) - 0.5) * 0.3);
  }
  return { bays, spots, props };
}
