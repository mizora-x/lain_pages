// Browser code for /admin/books: narrows the list while typing.
const filter = document.getElementById("book-filter");
const noMatch = document.getElementById("no-match");

if (filter instanceof HTMLInputElement) {
  const normalize = (text: string) => text.normalize("NFKC").toLowerCase();
  const sections = Array.from(document.querySelectorAll<HTMLElement>(".book-section")).map(
    (section) => ({
      section,
      books: Array.from(section.querySelectorAll<HTMLElement>("[data-search]")).map((book) => ({
        book,
        text: normalize(book.dataset.search ?? ""),
      })),
    }),
  );

  const apply = () => {
    const words = normalize(filter.value).split(/\s+/).filter(Boolean);
    let total = 0;
    for (const { section, books } of sections) {
      let shown = 0;
      for (const { book, text } of books) {
        const matches = words.every((word) => text.includes(word));
        book.hidden = !matches;
        if (matches) shown++;
      }
      section.hidden = shown === 0;
      total += shown;
    }
    if (noMatch) noMatch.hidden = total > 0;
  };

  filter.addEventListener("input", apply);
  // The browser may restore the typed text when coming back to this page.
  window.addEventListener("pageshow", apply);
}
