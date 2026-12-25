// Bookmarklet for Amazon product pages: reads the book from the page that is open and opens
// /admin/books/new with the form filled in. views/admin-books.ts wraps the bundled code in a
// function that supplies `newBookUrl`.
declare const newBookUrl: string;

// Amazon pads its detail labels with invisible direction marks.
const textOf = (element: Element | null | undefined) =>
  (element?.textContent ?? "")
    .replace(/[\u200e\u200f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

function readDetail(label: RegExp) {
  const rows = document.querySelectorAll(
    "#detailBullets_feature_div li, #productDetailsTable li, #productDetails_techSpec_section_1 tr",
  );
  for (const row of rows) {
    const text = textOf(row);
    if (label.test(text)) return text.replace(label, "").trim();
  }
  return "";
}

function readCover() {
  const image = document.querySelector<HTMLImageElement>(
    "#landingImage, #imgBlkFront, #ebooksImgBlkFront",
  );
  return image?.dataset.oldHires || image?.src || "";
}

const title = textOf(document.querySelector("#productTitle"));
if (title) {
  const asin = /\/(?:dp|gp\/product|gp\/aw\/d)\/([0-9A-Z]{10})/.exec(location.pathname)?.[1];
  const params = new URLSearchParams({
    title,
    author: textOf(document.querySelector("#bylineInfo .author a")),
    publisher: readDetail(/^(?:出版社|Publisher)\s*:?\s*/).replace(/\s*[;(（].*$/, ""),
    isbn: readDetail(/^ISBN-13\s*:?\s*/),
    cover_url: readCover(),
    amazon_url: asin ? `${location.origin}/dp/${asin}` : "",
  });
  window.open(`${newBookUrl}?${params}`);
} else {
  alert("Amazon の本のページを開いてから押してください");
}
