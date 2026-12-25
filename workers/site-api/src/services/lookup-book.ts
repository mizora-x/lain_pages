import type { NewBook } from "../data/books";

// Fills a book form from what is at hand when adding a book: an ISBN, an Amazon URL, or the
// text that the Amazon app shares ("<title> https://amzn.asia/d/…"). Every remote lookup is
// optional: whatever fails is left blank for the form.

export type BookDraft = Pick<
  Partial<NewBook>,
  "title" | "author" | "publisher" | "isbn" | "cover_url" | "amazon_url"
>;

const TIMEOUT_MS = 5000;
const SHORT_HOSTS = new Set(["amzn.asia", "amzn.to", "a.co"]);
const AMAZON_HOST = /^(?:www\.|m\.)?amazon\.(?:co\.jp|com)$/;
const ASIN_PATH = /\/(?:dp|gp\/product|gp\/aw\/d)\/([0-9A-Z]{10})(?=[/?#]|$)/;

const checkDigit13 = (first12: string) => {
  const sum = [...first12].reduce((acc, d, i) => acc + Number(d) * (i % 2 ? 3 : 1), 0);
  return String((10 - (sum % 10)) % 10);
};

const checkDigit10 = (first9: string) => {
  const sum = [...first9].reduce((acc, d, i) => acc + Number(d) * (10 - i), 0);
  const digit = (11 - (sum % 11)) % 11;
  return digit === 10 ? "X" : String(digit);
};

// Returns ISBN-13 for a valid ISBN-10 or ISBN-13, hyphenated or not.
export const toIsbn13 = (value: string): string | null => {
  const isbn = value.normalize("NFKC").replace(/[\s-]/g, "").toUpperCase();
  if (/^97[89]\d{10}$/.test(isbn)) {
    return checkDigit13(isbn.slice(0, 12)) === isbn[12] ? isbn : null;
  }
  if (/^\d{9}[\dX]$/.test(isbn) && checkDigit10(isbn.slice(0, 9)) === isbn[9]) {
    const first12 = `978${isbn.slice(0, 9)}`;
    return first12 + checkDigit13(first12);
  }
  return null;
};

// Amazon uses the ISBN-10 as the ASIN of a printed book. 979 ISBNs have no ISBN-10.
const toAsin = (isbn13: string): string | null => {
  if (!isbn13.startsWith("978")) return null;
  const first9 = isbn13.slice(3, 12);
  return first9 + checkDigit10(first9);
};

const findUrl = (text: string): URL | null => {
  const match = /https?:\/\/[^\s"<>]+/.exec(text);
  return match && URL.canParse(match[0]) ? new URL(match[0]) : null;
};

const request = (url: string, init?: RequestInit) =>
  fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });

// Only known Amazon hosts are ever requested, and redirects are read, not followed.
const resolveAsin = async (url: URL): Promise<string | null> => {
  let target = url;
  if (SHORT_HOSTS.has(url.hostname)) {
    const res = await request(`https://${url.hostname}${url.pathname}`, { redirect: "manual" });
    const location = res.headers.get("location");
    if (!location || !URL.canParse(location)) return null;
    target = new URL(location);
  }
  if (!AMAZON_HOST.test(target.hostname)) return null;
  return ASIN_PATH.exec(target.pathname)?.[1] ?? null;
};

// openBD titles follow library cataloguing: "題 = English title : 副題".
export const cleanTitle = (title: string) =>
  title
    .replace(/ = .*?(?= : |$)/, "")
    .replaceAll(" : ", " ")
    .replace(/\s+/g, " ")
    .trim();

// openBD lists everyone as "高橋,航平,1970- Boswell,Dustin" or "渋川よしき／著". The shelf
// shows one name, so keep the first.
export const firstAuthor = (authors: string): string | null => {
  const [first = ""] = authors.trim().split(/\s+/);
  const [family, given] = first
    .replace(/[／/].*$/, "")
    .split(",")
    .filter((part) => part && !/\d{4}/.test(part));
  if (!family) return null;
  if (!given) return family;
  const latin = /^[\x21-\x7e]+$/;
  return latin.test(family) && latin.test(given) ? `${given} ${family}` : `${family} ${given}`;
};

type OpenBdSummary = { title?: string; author?: string; publisher?: string; cover?: string };

const fetchOpenBd = async (isbn: string): Promise<OpenBdSummary | null> => {
  const res = await request(`https://api.openbd.jp/v1/get?isbn=${isbn}`);
  if (!res.ok) return null;
  const [record] = (await res.json()) as Array<{ summary?: OpenBdSummary } | null>;
  return record?.summary ?? null;
};

// This host allows CORS, which the 3D study on /reading needs to draw a cover. For an unknown
// ASIN it answers 200 with a 1x1 GIF.
const fetchAmazonCover = async (asin: string): Promise<string | null> => {
  const url = `https://m.media-amazon.com/images/P/${asin}.09._SCRM_SL1500_.jpg`;
  const res = await request(url, { method: "HEAD" });
  return res.ok && res.headers.get("content-type") === "image/jpeg" ? url : null;
};

const optional = async <T>(step: string, lookup: Promise<T | null>): Promise<T | null> => {
  try {
    return await lookup;
  } catch (error) {
    console.error("Book lookup failed", { step, error });
    return null;
  }
};

export const lookupBook = async (source: string): Promise<BookDraft> => {
  const url = findUrl(source);
  const sharedTitle = url ? source.slice(0, source.indexOf("http")).trim() : "";

  const directAsin = url ? await optional("asin", resolveAsin(url)) : null;
  const isbn = toIsbn13(directAsin ?? source);
  const asin = directAsin ?? (isbn && toAsin(isbn));
  if (!asin && !isbn) return { title: url ? sharedTitle : source.trim() };

  const [summary, amazonCover] = await Promise.all([
    isbn ? optional("openbd", fetchOpenBd(isbn)) : null,
    asin ? optional("cover", fetchAmazonCover(asin)) : null,
  ]);
  return {
    title: cleanTitle(summary?.title ?? "") || sharedTitle,
    author: firstAuthor(summary?.author ?? ""),
    publisher: summary?.publisher?.trim() || null,
    isbn,
    cover_url: amazonCover ?? (summary?.cover || null),
    amazon_url: asin && `https://www.amazon.co.jp/dp/${asin}`,
  };
};
