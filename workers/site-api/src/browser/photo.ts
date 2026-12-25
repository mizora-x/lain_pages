// Pure helpers for upload.ts, kept free of DOM APIs so they can be tested on their own.

const MAX_EDGE = 2048;

export const pad = (n: number) => String(n).padStart(2, "0");

export function fitWithinMaxEdge(width: number, height: number) {
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export const toJpegName = (name: string) => `${name.replace(/\.[^.]+$/, "")}.jpg`;

// EXIF DateTimeOriginal is camera-local with no TZ, and exifr returns it as a Date in the
// browser's zone. Read it back with local getters into a naive "YYYY-MM-DDTHH:MM:SS" so the
// Worker renders it as-is instead of converting through UTC.
export function toTakenAt(value: unknown): string {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) return "";
  const date = `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  return `${date}T${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;
}

// "2026-05-12T07:15:30" -> "'26 05 12 07:15"
export const formatStamp = (takenAt: string) =>
  `'${takenAt.slice(2, 16).replace("T", " ").replaceAll("-", " ")}`;
