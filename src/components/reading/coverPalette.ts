export interface CoverPalette {
  background: string;
  foreground: string;
  // Accent strip at the foot of the spine; only set for near-white covers.
  band?: string;
  bandForeground?: string;
}

type ColorBucket = { count: number; red: number; green: number; blue: number };

function quantizeToBucketKey(red: number, green: number, blue: number): number {
  return ((red >> 5) << 6) | ((green >> 5) << 3) | (blue >> 5);
}

function averageRgb(bucket: ColorBucket): number[] {
  return [bucket.red, bucket.green, bucket.blue].map((value) => Math.round(value / bucket.count));
}

function saturationOf(rgb: number[]): number {
  return (Math.max(...rgb) - Math.min(...rgb)) / 255;
}

function scoreBySaturation(bucket: ColorBucket, rgb: number[]): number {
  return bucket.count * (1 + saturationOf(rgb) * 1.5);
}

function relativeLuminance(rgb: number[]): number {
  const linear = rgb.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function readableOn(rgb: number[]): string {
  const luminance = relativeLuminance(rgb);
  return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? "#000000" : "#ffffff";
}

function toCss(rgb: number[]): string {
  return `rgb(${rgb.join(", ")})`;
}

const PAPER = "#f1ebdd";
const DEFAULT_BAND = [74, 68, 60];
const MIN_ACCENT_SHARE = 0.012;
const MIN_ACCENT_SATURATION = 0.3;

export function extractPalette(pixels: Uint8ClampedArray): CoverPalette | null {
  const buckets = new Map<number, ColorBucket>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const [red, green, blue] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const key = quantizeToBucketKey(red, green, blue);
    const bucket = buckets.get(key) ?? { count: 0, red: 0, green: 0, blue: 0 };
    bucket.count++;
    bucket.red += red;
    bucket.green += green;
    bucket.blue += blue;
    buckets.set(key, bucket);
  }

  let winner: number[] | null = null;
  let bestScore = 0;
  let accent: number[] | null = null;
  let bestAccentScore = 0;
  const minAccentCount = (pixels.length / 4) * MIN_ACCENT_SHARE;
  for (const bucket of buckets.values()) {
    const rgb = averageRgb(bucket);
    const score = scoreBySaturation(bucket, rgb);
    if (score > bestScore) {
      bestScore = score;
      winner = rgb;
    }
    const saturation = saturationOf(rgb);
    const accentScore = bucket.count * saturation ** 2;
    if (
      bucket.count >= minAccentCount &&
      saturation > MIN_ACCENT_SATURATION &&
      accentScore > bestAccentScore
    ) {
      bestAccentScore = accentScore;
      accent = rgb;
    }
  }
  if (!winner) return null;

  // Most technical covers are white. Bare white spines look unprinted, so use
  // warm paper and carry the cover's own accent color on the foot of the spine.
  if (relativeLuminance(winner) > 0.72 && saturationOf(winner) < 0.15) {
    const band = accent ?? DEFAULT_BAND;
    return {
      background: PAPER,
      foreground: "#2b251f",
      band: toCss(band),
      bandForeground: readableOn(band),
    };
  }
  return { background: toCss(winner), foreground: readableOn(winner) };
}
