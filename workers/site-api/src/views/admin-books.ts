import { html, raw } from "hono/html";
import filterScript from "../browser/book-filter.ts?browser";
import bookmarkletScript from "../browser/bookmarklet.ts?browser";
import type { Book } from "../data/books";
import type { BookDraft } from "../services/lookup-book";
import { renderBookForm, STATUS_OPTIONS } from "./books";
import { confirmSubmit } from "./form";
import { layout } from "./layout";

const renderQuickAdd = (source = "") => html`
	<form class="quick-add" method="GET" action="/admin/books/new">
		<label for="quick-add-source">Amazon の URL か ISBN</label>
		<input
			id="quick-add-source"
			type="text"
			name="q"
			value="${source}"
			placeholder="https://amzn.asia/d/…"
			autocomplete="off"
			required
		/>
		<button class="primary" type="submit">調べて追加</button>
	</form>
`;

const renderNotice = (source: string, draft: BookDraft, sameBook: Book | null) => {
  if (sameBook) {
    return html`<p class="notice">
			同じ本が登録済みかもしれません:
			<a href="/admin/books/${sameBook.id}/edit">${sameBook.title}</a>
		</p>`;
  }
  if (!source || (draft.title && draft.author)) return "";
  return html`<p class="notice">
		${
      draft.amazon_url || draft.isbn
        ? "見つからなかった項目があります。空欄を埋めてください（Kindle 版と洋書は、下のブックマークレットなら全項目が入ります）。"
        : "本を特定できませんでした。Amazon の商品ページの URL か ISBN を入れてください。"
    }
	</p>`;
};

// Wrapped in a function so a second click on the same page does not redeclare its constants.
const bookmarkletHref = (newBookUrl: string) =>
  `javascript:${encodeURIComponent(
    `void(newBookUrl=>{${bookmarkletScript}})(${JSON.stringify(newBookUrl)})`,
  )}`;

// Amazon serves any size of a cover by its URL; the list does not need the 1500px original.
const smallCover = (url: string) =>
  url.startsWith("https://m.media-amazon.com/")
    ? url.replace(/\._(SCRM_)?S[LXY]\d+_\.(?=\w+$)/, "._$1SL400_.")
    : url;

const renderBook = (book: Book) => html`
	<li
		id="book-${book.id}"
		class="book"
		data-search="${[book.title, book.author, book.category].filter(Boolean).join(" ")}"
	>
		<a class="frame" href="/admin/books/${book.id}/edit" tabindex="-1" aria-hidden="true">
			${
        book.cover_url
          ? html`<img src="${smallCover(book.cover_url)}" alt="" loading="lazy" />`
          : html`<span class="blank">表紙なし</span>`
      }
		</a>
		<div class="book-text">
			<a class="book-title" href="/admin/books/${book.id}/edit">${book.title}</a>
			${book.author ? html`<span class="book-author">${book.author}</span>` : ""}
			${
        book.rating
          ? html`<span class="rating" role="img" aria-label="評価 ${book.rating}"
						>${"★".repeat(book.rating)}</span
					>`
          : ""
      }
		</div>
		<form class="status-form" method="POST" action="/admin/books/${book.id}/status">
			${STATUS_OPTIONS.map(
        ([value, label]) => html`<button
					type="submit"
					name="status"
					value="${value}"
					aria-pressed="${book.status === value ? "true" : "false"}"
				>
					<span class="circled">${label}</span>
				</button>`,
      )}
		</form>
	</li>
`;

const SECTION_ORDER: Book["status"][] = ["reading", "to_read", "done"];

export const renderAdminBooks = (books: Book[]) => {
  const labels = new Map(STATUS_OPTIONS);
  const sections = SECTION_ORDER.map((status) => ({
    status,
    label: labels.get(status) ?? status,
    books: books.filter((book) => book.status === status),
  })).filter((section) => section.books.length > 0);
  return layout({
    title: "本",
    section: "books",
    body: html`
				<div class="page-head">
					<h1>本 <span class="total">${books.length}冊</span></h1>
					<a class="secondary" href="/admin/books/new">手入力で追加</a>
				</div>
				${renderQuickAdd()}
				${
          books.length === 0
            ? html`<p class="empty">
							まだ本がありません。上の欄に Amazon の URL を貼ると、題名や表紙が入った登録画面が開きます。
						</p>`
            : html`<div class="finder">
								<input
									id="book-filter"
									type="search"
									placeholder="題名・著者・カテゴリで絞り込む"
									aria-label="題名・著者・カテゴリで絞り込む"
									autocomplete="off"
								/>
								<nav aria-label="状態">
									${sections.map(
                    (section) =>
                      html`<a href="#${section.status}">${section.label} ${section.books.length}</a>`,
                  )}
								</nav>
							</div>
							<p id="no-match" class="empty" hidden>当てはまる本がありません。</p>
							${sections.map(
                (section) => html`<section class="book-section" id="${section.status}">
									<h2>${section.label} <span class="total">${section.books.length}冊</span></h2>
									<ul class="books">
										${section.books.map(renderBook)}
									</ul>
								</section>`,
              )}
							<script type="module">
								${raw(filterScript)}
							</script>`
        }
			`,
  });
};

export const renderNewBook = (opts: {
  source: string;
  draft: BookDraft;
  categories: string[];
  sameBook: Book | null;
  newBookUrl: string;
}) => {
  return layout({
    title: "本を追加",
    section: "books",
    body: html`
				<p class="back"><a href="/admin/books">本の一覧</a></p>
				${renderQuickAdd(opts.source)}
				${renderNotice(opts.source, opts.draft, opts.sameBook)}
				${renderBookForm({
          title: "本を追加",
          action: "/admin/books",
          submitLabel: "追加する",
          book: opts.draft,
          categories: opts.categories,
        })}
				<p class="bookmarklet">
					<a href="${bookmarkletHref(opts.newBookUrl)}">本棚に追加</a>
					<span
						>をブックマークバーにドラッグしておくと、Amazon の本のページで押すだけで、この画面が埋まった状態で開きます。</span
					>
				</p>
			`,
  });
};

export const renderEditBook = (book: Book, categories: string[]) => {
  const id = book.id;
  return layout({
    title: book.title,
    section: "books",
    body: html`
				<p class="back"><a href="/admin/books#book-${id}">本の一覧</a></p>
				${renderBookForm({
          title: "本を編集",
          action: `/admin/books/${id}`,
          submitLabel: "保存する",
          book,
          categories,
          showAll: true,
        })}
				<form
					class="discard"
					method="POST"
					action="/admin/books/${id}/delete"
					${confirmSubmit(`『${book.title}』を削除しますか？`)}
				>
					<button class="danger" type="submit">この本を削除</button>
				</form>
			`,
  });
};
