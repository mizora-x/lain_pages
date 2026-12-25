import * as THREE from "three";
import type { Book } from "@/data/books";
import { type CoverPalette, extractPalette } from "../coverPalette";
import { clothFor, coverAt, spineTitle } from "../theme";

// Everything printed on the books (spines, covers, page edges) lives in one
// texture atlas, so all of them share a single material.
const ATLAS = 4096;
const SPINE = 700; // Spine height in the units drawSpine works in.
const COVER = { w: 160, h: 208 };
const COVER_TIMEOUT = 6000;

interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BookModel {
  book: Book;
  /** Height, thickness and depth in metres. */
  h: number;
  t: number;
  d: number;
  geometry: THREE.BufferGeometry;
}

export interface Library {
  models: BookModel[];
  atlas: THREE.Texture;
}

/** Scrambles a book id into [0, 1): scattered, but the same on every visit. */
export function hash(id: number, salt = 0): number {
  const s = Math.sin(id * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// The schema has no page count or trim size, so they come from the id.
function dimensions(book: Book, aspect: number) {
  const r = hash(book.id, 1);
  let h = 0.21 + Math.round(hash(book.id, 2) * 2) * 0.011;
  let t = 0.017 + r * 0.019;
  if (book.category === "図鑑") [h, t] = [0.257, 0.027];
  if (book.category === "一般書籍") [h, t] = [0.188, 0.016 + r * 0.01];
  return { h, t, d: h * aspect };
}

/** Resolves to null when the image is missing or its host does not allow CORS. */
export function loadCover(url: string, signal: AbortSignal): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    const finish = (result: HTMLImageElement | null) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      image.onload = image.onerror = null;
      resolve(result);
    };
    const cancel = () => {
      finish(null);
      image.src = "";
    };
    const timer = setTimeout(cancel, COVER_TIMEOUT);
    signal.addEventListener("abort", cancel);
    image.crossOrigin = "anonymous";
    image.onload = () => finish(image.naturalWidth ? image : null);
    image.onerror = () => finish(null);
    image.src = url;
  });
}

function readPalette(image: HTMLImageElement): CoverPalette | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.drawImage(image, 0, 0, 32, 32);
  return extractPalette(g.getImageData(0, 0, 32, 32).data);
}

const FULL_WIDTH = /[^\x20-\x7e]/;
const TURNED = /[ー－―〜～「」『』（）()［］\-…:：]/;
const runsOf = (text: string) => text.match(/[\x20-\x7e]+|[^\x20-\x7e]/g) ?? [];

function lineLength(g: CanvasRenderingContext2D, text: string, size: number) {
  let length = 0;
  for (const run of runsOf(text))
    length += FULL_WIDTH.test(run) ? size * 1.02 : g.measureText(run).width;
  return length;
}

/** One vertical line: Japanese stands upright, Latin runs are turned sideways. */
function verticalText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  top: number,
  size: number,
) {
  let y = top;
  for (const run of runsOf(text)) {
    const wide = FULL_WIDTH.test(run);
    const length = wide ? size * 1.02 : g.measureText(run).width;
    g.save();
    g.translate(x, y + length / 2);
    if (!wide || TURNED.test(run)) g.rotate(Math.PI / 2);
    g.fillText(run, 0, 0);
    g.restore();
    y += length;
  }
}

/** Splits a long title near its middle, at a space, mark or particle if any. */
function splitTitle(title: string): string[] {
  const middle = title.length / 2;
  const breaks = [...title.matchAll(/[ 　:：〜～―]|(?<=[のとではをにが])/g)]
    .map((match) => match.index + (match[0] ? 1 : 0))
    .sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  const at = breaks[0] ?? Math.round(middle);
  return [title.slice(0, at).trim(), title.slice(at).trim()].filter(Boolean);
}

interface Fonts {
  sans: string;
  serif: string;
}

function drawSpine(
  g: CanvasRenderingContext2D,
  book: Book,
  palette: CoverPalette,
  region: Region,
  fonts: Fonts,
) {
  const scale = region.h / SPINE;
  const w = region.w / scale;
  g.save();
  g.translate(region.x, region.y);
  g.scale(scale, scale);
  g.beginPath();
  g.rect(0, 0, w, SPINE);
  g.clip();
  g.fillStyle = palette.background;
  g.fillRect(0, 0, w, SPINE);
  const style = Math.floor(hash(book.id, 5) * 4);
  g.fillStyle = palette.band ?? "rgba(0,0,0,.2)";
  if (style === 0) g.fillRect(0, SPINE - 118, w, 118);
  if (style === 1) g.fillRect(0, 0, w, 34);
  if (style === 2) for (const y of [30, 40, SPINE - 44]) g.fillRect(0, y, w, 4);

  g.textAlign = "center";
  g.textBaseline = "middle";
  const top = 54;
  const room = SPINE - top - 136;
  const face = style === 2 ? fonts.serif : fonts.sans;
  const fit = (lines: string[], cap: number) => {
    let size = cap;
    for (; size > 9; size--) {
      g.font = `700 ${size}px ${face}`;
      if (lines.every((line) => lineLength(g, line, size) <= room)) break;
    }
    return size;
  };
  const title = spineTitle(book.title);
  let lines = [title];
  let size = fit(lines, w * 0.62);
  if (size < w * 0.4) {
    const two = splitTitle(title);
    const twoSize = fit(two, w * 0.4);
    if (twoSize > size) [lines, size] = [two, twoSize];
  }
  g.font = `700 ${size}px ${face}`;
  g.fillStyle = palette.foreground;
  lines.forEach((line, i) => {
    verticalText(g, line, w / 2 + ((lines.length - 1) / 2 - i) * size * 1.16, top, size);
  });

  const author = (book.author ?? "")
    .split(/[,、，／/]/)[0]
    .replace(/\s/g, "")
    .slice(0, 9);
  const small = Math.min(w * 0.3, 20);
  g.font = `500 ${small}px ${fonts.sans}`;
  const length = lineLength(g, author, small);
  if (style === 0) g.fillStyle = palette.bandForeground ?? palette.foreground;
  if (length < 110) verticalText(g, author, w / 2, SPINE - 8 - length, small);
  g.restore();
}

/** Cloth-bound cover for books without a usable image. */
export function drawClothCover(
  g: CanvasRenderingContext2D,
  book: Book,
  palette: CoverPalette,
  region: Region,
  fonts: Fonts,
) {
  const { x, y, w, h } = region;
  g.save();
  g.fillStyle = palette.background;
  g.fillRect(x, y, w, h);
  g.strokeStyle = g.fillStyle = palette.foreground;
  g.lineWidth = w / 160;
  g.strokeRect(x + w * 0.07, y + w * 0.07, w * 0.86, h - w * 0.14);
  const size = w * 0.092;
  g.font = `700 ${size}px ${fonts.serif}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const lines: string[] = [];
  let line = "";
  for (const char of spineTitle(book.title)) {
    if (g.measureText(line + char).width > w * 0.7) {
      lines.push(line);
      line = "";
    }
    line += char;
  }
  lines.push(line);
  lines.slice(0, 6).forEach((text, i) => {
    g.fillText(text, x + w / 2, y + h * 0.26 + i * size * 1.45);
  });
  g.font = `500 ${w * 0.058}px ${fonts.sans}`;
  g.fillText((book.author ?? "").slice(0, 20), x + w / 2, y + h * 0.84, w * 0.76);
  g.restore();
}

function drawPageEdges(g: CanvasRenderingContext2D, { x, y, w, h }: Region) {
  for (let i = 0; i < w; i++) {
    const v = 188 + Math.floor(hash(i, 9) * 52);
    g.fillStyle = `rgb(${v},${v - 9},${v - 30})`;
    g.fillRect(x + i, y, 1, h);
  }
}

type Vec3 = [number, number, number];

/** One book: rounded spine towards +Z, front cover towards +X, recessed pages. */
function bookGeometry(
  { h, t, d }: { h: number; t: number; d: number },
  spine: Region,
  cover: Region,
  pages: Region,
) {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const quad = (points: Vec3[], normals: Vec3[], pixels: [number, number][]) => {
    const start = position.length / 3;
    points.forEach((point, k) => {
      position.push(...point);
      normal.push(...normals[k]);
      uv.push(pixels[k][0] / ATLAS, 1 - pixels[k][1] / ATLAS);
    });
    index.push(start, start + 1, start + 2, start, start + 2, start + 3);
  };
  const H = h / 2;
  const X = t / 2;
  const Z = d / 2;
  const r = Math.min(0.0035, t * 0.2);
  // An upright strip from point a to point b, seen from outside left to right.
  const wall = (
    [ax, az]: [number, number],
    [bx, bz]: [number, number],
    na: Vec3,
    nb: Vec3,
    [ua, ub]: [number, number],
    [top, bottom]: [number, number],
  ) =>
    quad(
      [
        [ax, -H, az],
        [bx, -H, bz],
        [bx, H, bz],
        [ax, H, az],
      ],
      [na, nb, nb, na],
      [
        [ua, bottom],
        [ub, bottom],
        [ub, top],
        [ua, top],
      ],
    );

  const outline: { at: [number, number]; n: Vec3 }[] = [];
  for (let i = 0; i <= 9; i++) {
    // Two quarter circles: from the back cover round the spine to the front.
    const right = i > 4;
    const angle = Math.PI - ((right ? i - 1 : i) / 8) * Math.PI;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    outline.push({
      at: [(right ? X - r : -X + r) + cos * r, Z - r + sin * r],
      n: [cos, 0, sin],
    });
  }
  const spineU = (x: number) => spine.x + 1 + ((x + X) / t) * (spine.w - 2);
  for (let i = 0; i < outline.length - 1; i++) {
    const [a, b] = [outline[i], outline[i + 1]];
    wall(
      a.at,
      b.at,
      a.n,
      b.n,
      [spineU(a.at[0]), spineU(b.at[0])],
      [spine.y + 1, spine.y + spine.h - 1],
    );
  }
  wall(
    [X, Z - r],
    [X, -Z],
    [1, 0, 0],
    [1, 0, 0],
    [cover.x + 1, cover.x + cover.w - 1],
    [cover.y + 1, cover.y + cover.h - 1],
  );
  // The back cover repeats a plain patch of the spine's colour.
  wall(
    [-X, -Z],
    [-X, Z - r],
    [-1, 0, 0],
    [-1, 0, 0],
    [spine.x + 2, spine.x + 5],
    [spine.y + spine.h * 0.066, spine.y + spine.h * 0.07],
  );
  const inset = 0.0014;
  const { x, y, w, h: ph } = pages;
  const edge: [number, number][] = [
    [x, y + ph],
    [x + w, y + ph],
    [x + w, y],
    [x, y],
  ];
  const facing = (n: Vec3): Vec3[] => [n, n, n, n];
  quad(
    [
      [X, -H, -Z + inset],
      [-X, -H, -Z + inset],
      [-X, H, -Z + inset],
      [X, H, -Z + inset],
    ],
    facing([0, 0, -1]),
    edge,
  );
  const front = Z - r * 0.4;
  quad(
    [
      [-X, H - inset, front],
      [X, H - inset, front],
      [X, H - inset, -Z],
      [-X, H - inset, -Z],
    ],
    facing([0, 1, 0]),
    edge,
  );
  quad(
    [
      [X, -H + inset, front],
      [-X, -H + inset, front],
      [-X, -H + inset, -Z],
      [X, -H + inset, -Z],
    ],
    facing([0, -1, 0]),
    edge,
  );
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** Shrinks spines, then covers, until every book fits in the atlas. */
function planAtlas(sizes: { h: number; t: number }[]) {
  for (let scale = 1; ; scale *= 0.94) {
    const cellW = Math.floor(COVER.w * Math.min(1, scale * 1.6));
    const cellH = Math.floor((cellW / COVER.w) * COVER.h);
    const columns = Math.floor(ATLAS / cellW);
    // Cell 0 holds the page edges.
    const cell = (i: number): Region => ({
      x: (i % columns) * cellW,
      y: Math.floor(i / columns) * cellH,
      w: cellW,
      h: cellH,
    });
    const spineH = Math.floor(SPINE * scale);
    let x = 0;
    let y = Math.ceil((sizes.length + 1) / columns) * cellH + 4;
    const spines = sizes.map(({ h, t }): Region => {
      const w = Math.round((t / h) * spineH);
      if (x + w > ATLAS) {
        x = 0;
        y += spineH + 4;
      }
      const region = { x, y, w, h: spineH };
      x += w + 4;
      return region;
    });
    if (y + spineH <= ATLAS) return { cell, spines };
  }
}

export async function buildLibrary(
  books: Book[],
  { fonts, half, signal }: { fonts: Fonts; half: boolean; signal: AbortSignal },
): Promise<Library> {
  const covers = await Promise.all(
    books.map((book) => (book.coverUrl ? loadCover(coverAt(book.coverUrl, 240), signal) : null)),
  );
  signal.throwIfAborted();

  const sizes = books.map((book, i) => {
    const cover = covers[i];
    const aspect = cover ? cover.naturalWidth / cover.naturalHeight : 0.72;
    return dimensions(book, Math.min(0.95, Math.max(0.6, aspect)));
  });
  const { cell, spines } = planAtlas(sizes);
  const canvas = document.createElement("canvas");
  const k = half ? 0.5 : 1;
  canvas.width = canvas.height = ATLAS * k;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("2D canvas is not available");
  g.scale(k, k);
  g.fillStyle = "#cfc6b4";
  g.fillRect(0, 0, ATLAS, ATLAS);
  const pages = cell(0);
  drawPageEdges(g, pages);
  const inner = { x: pages.x + 6, y: pages.y + 6, w: pages.w - 12, h: pages.h - 12 };

  const models = books.map((book, i) => {
    const image = covers[i];
    const palette = (image && readPalette(image)) ?? clothFor(book);
    const cover = cell(i + 1);
    if (image) g.drawImage(image, cover.x, cover.y, cover.w, cover.h);
    else drawClothCover(g, book, palette, cover, fonts);
    drawSpine(g, book, palette, spines[i], fonts);
    return { book, ...sizes[i], geometry: bookGeometry(sizes[i], spines[i], cover, inner) };
  });
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  return { models, atlas };
}
